import path from 'node:path';
import type {
    ProjectSchema,
    ProjectSources,
} from '../../src/lib/project-import/project-source';
import { findDatabases, likelyDatabaseOf, parseAddress } from './connections';
import { DatabaseError, readDatabase } from './read-database';
import { scanProject, type ProjectScan } from './scan';
import { findSchemaFiles, readSchemaFile } from './schema-files';

export { DatabaseError };

/** Where the project has a schema. Reads files and connects to nothing. */
export const listSources = async (root: string): Promise<ProjectSources> => {
    const scan = await scanProject(root);
    const [files, databases] = await Promise.all([
        findSchemaFiles(scan),
        findDatabases(scan),
    ]);
    // What stays here is for the server only, above all the passwords
    return {
        files: files.map(({ id, kind, path, fileCount, madeFrom }) => ({
            id,
            kind,
            path,
            fileCount,
            madeFrom,
        })),
        databases: databases.map(({ id, databaseType, address, origin }) => ({
            id,
            databaseType,
            address,
            origin,
        })),
        isComplete: scan.isComplete,
    };
};

const packageFoldersOf = ({ root, files }: ProjectScan): string[] => [
    ...new Set([
        root,
        ...files
            .filter((file) => path.basename(file) === 'package.json')
            .map((file) => path.dirname(file)),
    ]),
];

/**
 * Reads one of the sources that listSources() found, or a database whose
 * address was typed in. Undefined for a source that is not there (any more).
 */
export const readSource = async (
    root: string,
    { id, address }: { id?: unknown; address?: unknown }
): Promise<ProjectSchema | undefined> => {
    const scan = await scanProject(root);
    if (typeof address === 'string') {
        const connection = parseAddress(address, root);
        if (!connection) {
            throw new DatabaseError(
                'This is not the address of a database. It has to look like mysql://user:password@localhost:3306/my_db or be the path of an SQLite file.'
            );
        }
        return readDatabase(connection, packageFoldersOf(scan));
    }
    const file = (await findSchemaFiles(scan)).find((file) => file.id === id);
    if (file) {
        return {
            ...(await readSchemaFile(root, file)),
            likelyDatabaseType:
                (await findDatabases(scan))[0]?.databaseType ??
                (await likelyDatabaseOf(scan)),
        };
    }
    const database = (await findDatabases(scan)).find(
        (database) => database.id === id
    );
    return (
        database && readDatabase(database.connection, packageFoldersOf(scan))
    );
};
