import {
    mkdir,
    readdir,
    readFile,
    rename,
    rm,
    stat,
    utimes,
    writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import type { DiagramChanges } from '../src/context/storage-context/diagram-changes';
import {
    applyDiagramChanges,
    diagramCollectionNames,
} from '../src/context/storage-context/diagram-changes';
import type { Diagram } from '../src/lib/domain/diagram';

export const FILE_ENDING = '.schema.json';
const FORMAT_VERSION = 1;

/** A diagram file that exists but cannot be used */
export interface FileProblem {
    file: string;
    message: string;
}

export class UnreadableFilesError extends Error {
    constructor(problems: FileProblem[]) {
        super(
            problems
                .map(({ file, message }) => `${file}: ${message}`)
                .join('; ')
        );
    }
}

export class DiagramExistsError extends Error {}

interface DiagramFile {
    file: string;
    diagram: Diagram;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const parseDiagramFile = (text: string, updatedAt: Date): Diagram => {
    const content: unknown = JSON.parse(text.replace(/^\uFEFF/, ''));
    if (!isObject(content)) {
        throw new Error('this is not a diagram');
    }
    const { formatVersion, ...diagram } = content;
    if (typeof formatVersion === 'number' && formatVersion > FORMAT_VERSION) {
        throw new Error('it was written by a newer version of schemacanvas');
    }
    for (const key of ['id', 'name', 'databaseType']) {
        if (typeof diagram[key] !== 'string' || !diagram[key]) {
            throw new Error(`"${key}" is missing`);
        }
    }
    for (const name of diagramCollectionNames) {
        const items = (diagram[name] ??= []);
        if (
            !Array.isArray(items) ||
            !items.every(
                (item) => isObject(item) && typeof item.id === 'string'
            )
        ) {
            throw new Error(`"${name}" has to be a list of objects with an id`);
        }
    }
    const createdAt = new Date(diagram.createdAt as string);
    return {
        ...diagram,
        createdAt: isNaN(createdAt.getTime()) ? updatedAt : createdAt,
        updatedAt,
    } as unknown as Diagram;
};

const FIRST_KEYS = ['id', 'name', 'schema', 'type'];

/** The same content always gives the same text, which keeps Git diffs small. */
const withSortedKeys = (value: unknown): unknown => {
    if (Array.isArray(value)) {
        return value.map(withSortedKeys);
    }
    if (!isObject(value) || value instanceof Date) {
        return value;
    }
    const rank = (key: string) => {
        const index = FIRST_KEYS.indexOf(key);
        return index < 0 ? FIRST_KEYS.length : index;
    };
    return Object.fromEntries(
        Object.entries(value)
            .sort(([a], [b]) => rank(a) - rank(b) || (a < b ? -1 : 1))
            .map(([key, item]) => [key, withSortedKeys(item)])
    );
};

/** `updatedAt` is the time of the file: in it, every merge would conflict. */
export const diagramFileText = (diagram: Diagram): string => {
    const collections = Object.fromEntries(
        diagramCollectionNames.map((name) => [
            name,
            withSortedKeys(diagram[name] ?? []),
        ])
    );
    const content = {
        formatVersion: FORMAT_VERSION,
        id: diagram.id,
        name: diagram.name,
        databaseType: diagram.databaseType,
        databaseEdition: diagram.databaseEdition ?? undefined,
        createdAt: diagram.createdAt,
        ...collections,
    };
    return `${JSON.stringify(content, null, 2)}\n`;
};

const slugOf = (name: string): string => {
    const slug = name
        .normalize('NFC')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .slice(0, 60)
        .replace(/^-+|-+$/g, '');
    // Windows does not allow files with these names
    const isReserved = /^(con|prn|aux|nul|com\d|lpt\d)$/.test(slug);
    return !slug ? 'diagram' : isReserved ? `${slug}-diagram` : slug;
};

/** One file per diagram. The id in the file counts, not the file's name. */
export class DiagramFiles {
    private lastOperation: Promise<unknown> = Promise.resolve();

    constructor(private readonly dir: string) {}

    /** The diagrams and what is wrong with the files that cannot be read */
    list(): Promise<{ diagrams: Diagram[]; problems: FileProblem[] }> {
        return this.inOrder(async () => {
            const { files, problems } = await this.readAll();
            return { diagrams: files.map(({ diagram }) => diagram), problems };
        });
    }

    get(id: string): Promise<Diagram | undefined> {
        return this.inOrder(async () => (await this.find(id))?.diagram);
    }

    add(diagram: Diagram): Promise<void> {
        return this.inOrder(async () => {
            if (await this.find(diagram.id)) {
                throw new DiagramExistsError(
                    `There already is a diagram with the id ${diagram.id}`
                );
            }
            await mkdir(this.dir, { recursive: true });
            await this.write(await this.freeName(diagram.name), diagram);
        });
    }

    /**
     * Resolves with the time of the version that the changes were applied to,
     * or with nothing if the diagram does not exist.
     */
    change(id: string, changes: DiagramChanges): Promise<Date | undefined> {
        return this.inOrder(async () => {
            const found = await this.find(id);
            if (!found) {
                return undefined;
            }
            const { file, diagram } = found;
            const changed = applyDiagramChanges(diagram, changes);
            await this.write(file, changed);

            // A name that somebody gave the file by hand stays
            const oldSlug = slugOf(diagram.name);
            const number = file.startsWith(oldSlug)
                ? file.slice(oldSlug.length, -FILE_ENDING.length)
                : undefined;
            if (
                slugOf(changed.name) !== oldSlug &&
                number !== undefined &&
                /^(-\d+)?$/.test(number)
            ) {
                await rename(
                    path.join(this.dir, file),
                    path.join(this.dir, await this.freeName(changed.name))
                );
            }
            return diagram.updatedAt;
        });
    }

    remove(id: string): Promise<void> {
        return this.inOrder(async () => {
            const found = await this.find(id);
            if (found) {
                await rm(path.join(this.dir, found.file));
            }
        });
    }

    private inOrder<T>(operation: () => Promise<T>): Promise<T> {
        const result = this.lastOperation.then(operation);
        this.lastOperation = result.catch(() => undefined);
        return result;
    }

    private async fileNames(): Promise<string[]> {
        try {
            return (await readdir(this.dir)).sort();
        } catch (error) {
            // The folder is made when the first diagram is saved
            if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
                return [];
            }
            throw error;
        }
    }

    private async readAll(): Promise<{
        files: DiagramFile[];
        problems: FileProblem[];
    }> {
        const files: DiagramFile[] = [];
        const problems: FileProblem[] = [];
        for (const file of await this.fileNames()) {
            if (!file.endsWith(FILE_ENDING) || file.startsWith('.')) {
                continue;
            }
            try {
                const fullPath = path.join(this.dir, file);
                const { mtimeMs } = await stat(fullPath);
                const diagram = parseDiagramFile(
                    await readFile(fullPath, 'utf8'),
                    new Date(Math.round(mtimeMs))
                );
                const twin = files.find((f) => f.diagram.id === diagram.id);
                if (twin) {
                    throw new Error(`it has the same "id" as ${twin.file}`);
                }
                files.push({ file, diagram });
            } catch (error) {
                problems.push({
                    file,
                    message:
                        error instanceof Error ? error.message : String(error),
                });
            }
        }
        return { files, problems };
    }

    private async find(id: string): Promise<DiagramFile | undefined> {
        const { files, problems } = await this.readAll();
        const found = files.find(({ diagram }) => diagram.id === id);
        // It may be in the file that cannot be read, so it is not "deleted"
        if (!found && problems.length > 0) {
            throw new UnreadableFilesError(problems);
        }
        return found;
    }

    private async freeName(name: string): Promise<string> {
        const used = new Set(
            (await this.fileNames()).map((file) =>
                file.normalize('NFC').toLowerCase()
            )
        );
        const slug = slugOf(name);
        for (let number = 1; ; number++) {
            const file = `${slug}${number > 1 ? `-${number}` : ''}${FILE_ENDING}`;
            if (!used.has(file)) {
                return file;
            }
        }
    }

    /** The old file stays complete until the new one is. */
    private async write(file: string, diagram: Diagram): Promise<void> {
        const temporary = path.join(this.dir, `.${file}.${process.pid}.tmp`);
        try {
            await writeFile(temporary, diagramFileText(diagram));
            await utimes(temporary, new Date(), diagram.updatedAt);
            await rename(temporary, path.join(this.dir, file));
        } catch (error) {
            await rm(temporary, { force: true });
            throw error;
        }
    }
}
