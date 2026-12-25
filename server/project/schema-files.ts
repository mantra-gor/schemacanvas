import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { DatabaseType } from '../../src/lib/domain/database-type';
import type {
    ProjectFile,
    ProjectFileKind,
    ProjectSchema,
} from '../../src/lib/project-import/project-source';
import { prismaProviderOf, prismaToSQL } from './prisma-schema';
import { pathFrom, readStart, type ProjectScan } from './scan';

/** More would be the data of a database. The editor has the same limit. */
const MAX_FILE_BYTES = 50 * 1024 * 1024;
/** Enough to find the first table of a script */
const START_BYTES = 1024 * 1024;

const CREATE_TABLE = /\bCREATE\s+(?:\w+\s+){0,4}TABLE\b/i;

/** What undoes a migration: 1_users.down.sql, down.sql, U1__users.sql */
const UNDO_FILE = /(?:^|[._-])(?:down|undo|rollback|revert)\.sql$|^U\d.*__/i;
/** 0001_users.sql, 2026-01-31-users.sql, V1.2__users.sql, 1_users.up.sql */
const NUMBERED_FILE = /^V?\d.*\.sql$/i;
/** Flyway runs these after the others */
const REPEATABLE_FILE = /^R__.*\.sql$/i;
/** Prisma, Diesel and newer versions of Drizzle: one folder per migration */
const FILE_IN_NUMBERED_FOLDER = /^(?:migration|up)\.sql$/i;

/**
 * The line above the statements that make or undo a migration, in files of
 * goose, sql-migrate, dbmate, Play and node-pg-migrate
 */
const SECTION =
    /^\s*(?:--|#)\s*(?:\+(?:goose|migrate)\s+(up|down)|migrate:(up|down)|-+\s*!(up|down)s|(up|down) migration)\b/i;

/** Schemas in there are examples more often than the one of the project */
const EXAMPLE_FOLDER =
    /(?:^|\/)(?:tests?|__tests__|e2e|specs?|fixtures|examples?|samples?|docs)\//i;

const KINDS: ProjectFileKind[] = ['prisma', 'migrations', 'sql', 'dbml'];

export interface SchemaFile extends ProjectFile {
    /** In the order in which they apply */
    files: string[];
}

const byNumber = (a: string, b: string) =>
    a.localeCompare(b, 'en', { numeric: true });

const readText = async (file: string): Promise<string> => {
    const { size } = await stat(file);
    if (size > MAX_FILE_BYTES) {
        throw new Error(
            `${path.basename(file)} is larger than ${MAX_FILE_BYTES / 1024 / 1024} MB. Export the database without its data and import that file.`
        );
    }
    const bytes = await readFile(file);
    // Windows PowerShell writes UTF-16
    const encoding =
        bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'utf-8';
    return new TextDecoder(encoding).decode(bytes);
};

const hasTables = async (files: string[]): Promise<boolean> => {
    for (const file of files) {
        const start = await readStart(file, START_BYTES).catch(() => undefined);
        // The zeros of UTF-16
        if (start && CREATE_TABLE.test(start.toString().replaceAll('\0', ''))) {
            return true;
        }
    }
    return false;
};

const addTo = (groups: Map<string, string[]>, key: string, file: string) =>
    groups.set(key, [...(groups.get(key) ?? []), file]);

const findSQL = async (files: string[]) => {
    const migrations = new Map<string, string[]>();
    const scripts: string[] = [];
    const repeatable: string[] = [];

    for (const file of files) {
        const name = path.basename(file);
        const folder = path.dirname(file);
        if (!/\.sql$/i.test(name) || UNDO_FILE.test(name)) continue;
        if (
            FILE_IN_NUMBERED_FOLDER.test(name) &&
            /^V?\d/i.test(path.basename(folder))
        ) {
            addTo(migrations, path.dirname(folder), file);
        } else if (NUMBERED_FILE.test(name)) {
            addTo(migrations, folder, file);
        } else if (REPEATABLE_FILE.test(name)) {
            repeatable.push(file);
        } else {
            scripts.push(file);
        }
    }

    const found: { kind: ProjectFileKind; at: string; files: string[] }[] = [];
    for (const [folder, group] of migrations) {
        const ordered = [
            ...group.sort(byNumber),
            ...repeatable
                .filter((file) => path.dirname(file) === folder)
                .sort(byNumber),
        ];
        if (await hasTables(ordered)) {
            found.push({ kind: 'migrations', at: folder, files: ordered });
        }
    }
    for (const file of scripts) {
        if (await hasTables([file])) {
            found.push({ kind: 'sql', at: file, files: [file] });
        }
    }
    return found;
};

/**
 * A schema is one file, or all files in the folder of the main one, which is
 * the one that names the database.
 */
const findPrisma = async (files: string[]) => {
    const all = files.filter((file) => file.endsWith('.prisma'));
    const providers = new Map<string, string>();
    for (const file of all) {
        const provider = prismaProviderOf(await readText(file).catch(() => ''));
        if (provider) providers.set(file, provider);
    }
    const folders = [...providers.keys()].map((main) => path.dirname(main));
    /** The nearest folder with a main file */
    const folderOf = (part: string) =>
        folders
            .filter((folder) => part.startsWith(folder + path.sep))
            .sort((a, b) => b.length - a.length)[0];

    const found: {
        kind: ProjectFileKind;
        at: string;
        folder: string;
        files: string[];
    }[] = [];
    for (const [main, provider] of providers) {
        // MongoDB has no tables
        if (provider === 'mongodb') continue;
        const folder = path.dirname(main);
        const parts = all.filter(
            (file) =>
                file === main ||
                (!providers.has(file) && folderOf(file) === folder)
        );
        const isAlone = folders.filter((other) => other === folder).length < 2;
        found.push({
            kind: 'prisma',
            at: parts.length > 1 && isAlone ? folder : main,
            folder,
            files: parts,
        });
    }
    return found;
};

/**
 * The schema from which Prisma made the migrations of a folder. They are
 * beside the schema, or beside the folder with the files of the schema.
 */
const schemaOfMigrations = (
    migrations: string,
    schemas: { at: string; folder: string }[],
    files: Set<string>
): string | undefined => {
    // Only Prisma writes this file
    if (!files.has(path.join(migrations, 'migration_lock.toml'))) return;
    const parent = path.dirname(migrations);
    const beside = schemas.filter(({ folder }) => folder === parent);
    const candidates =
        beside.length > 0
            ? beside
            : schemas.filter(({ folder }) => path.dirname(folder) === parent);
    return candidates.length === 1 ? candidates[0].at : undefined;
};

export const findSchemaFiles = async ({
    root,
    files,
}: ProjectScan): Promise<SchemaFile[]> => {
    const prisma = await findPrisma(files);
    const allFiles = new Set(files);
    const found = [
        ...prisma,
        ...(await findSQL(files)),
        ...files
            .filter((file) => /\.dbml$/i.test(file))
            .map((file) => ({
                kind: 'dbml' as const,
                at: file,
                files: [file],
            })),
    ].map(({ kind, at, files }): SchemaFile => {
        const shownPath = pathFrom(root, at);
        const schema =
            kind === 'migrations'
                ? schemaOfMigrations(at, prisma, allFiles)
                : undefined;
        return {
            id: `${kind}:${shownPath}`,
            kind,
            path: shownPath,
            fileCount: files.length,
            madeFrom: schema && pathFrom(root, schema),
            files,
        };
    });
    const rank = ({ kind, path }: SchemaFile) =>
        KINDS.indexOf(kind) + (EXAMPLE_FOLDER.test(path) ? KINDS.length : 0);
    // The scan has those near the top first, and sorting keeps that order
    return found.sort((a, b) => rank(a) - rank(b));
};

/** Leaves out the part of a file that undoes the migration */
const withoutUndo = (sql: string): string => {
    let isUndo = false;
    return sql
        .split('\n')
        .filter((line) => {
            const section = SECTION.exec(line)?.slice(1).find(Boolean);
            if (section) isUndo = section.toLowerCase() === 'down';
            return !isUndo;
        })
        .join('\n');
};

/** The last statement of a file may lack its semicolon */
const isFinished = (sql: string): boolean => {
    const last = sql
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('--'))
        .at(-1);
    return !last || /;$|^GO$|\*\/$|;\s*--/i.test(last);
};

const joinSQL = async (root: string, files: string[]): Promise<string> => {
    const parts: string[] = [];
    for (const file of files) {
        const sql = withoutUndo((await readText(file)).replace(/\r\n/g, '\n'));
        parts.push(
            `-- ${pathFrom(root, file)}\n${sql.trim()}${isFinished(sql) ? '' : '\n;'}\n`
        );
    }
    return parts.join('\n');
};

const PROVIDERS: Record<string, DatabaseType> = {
    postgresql: DatabaseType.POSTGRESQL,
    postgres: DatabaseType.POSTGRESQL,
    mysql: DatabaseType.MYSQL,
    sqlite: DatabaseType.SQLITE,
    sqlserver: DatabaseType.SQL_SERVER,
    cockroachdb: DatabaseType.COCKROACHDB,
};

/** Prisma and Drizzle write down which database their migrations are for. */
const databaseOfMigrations = async (
    folder: string
): Promise<DatabaseType | undefined> => {
    const read = (...names: string[]) =>
        readFile(path.join(folder, ...names), 'utf8').catch(() => '');
    const provider =
        /^\s*provider\s*=\s*"(\w+)"/m.exec(
            await read('migration_lock.toml')
        )?.[1] ??
        /"dialect"\s*:\s*"(\w+)"/.exec(
            await read('meta', '_journal.json')
        )?.[1];
    return provider ? PROVIDERS[provider] : undefined;
};

export const readSchemaFile = async (
    root: string,
    { kind, path: shownPath, files }: SchemaFile
): Promise<ProjectSchema> => {
    switch (kind) {
        case 'prisma': {
            const texts = await Promise.all(files.map(readText));
            const schema = texts.join('\n');
            return {
                method: 'ddl',
                text: `-- The tables of ${shownPath}\n\n${prismaToSQL(schema)}`,
                databaseType: PROVIDERS[prismaProviderOf(schema) ?? ''],
            };
        }
        case 'dbml':
            return { method: 'dbml', text: await readText(files[0]) };
        case 'sql':
            return {
                method: 'ddl',
                text: withoutUndo(await readText(files[0])),
            };
        case 'migrations':
            return {
                method: 'ddl',
                text: await joinSQL(root, files),
                databaseType: await databaseOfMigrations(
                    path.resolve(root, shownPath)
                ),
            };
    }
};
