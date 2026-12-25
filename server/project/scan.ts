import { existsSync } from 'node:fs';
import { open, readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

const MAX_DEPTH = 10;
const MAX_ENTRIES = 50_000;

/** Folders with installed or generated files. Hidden ones are left out too. */
const SKIPPED_FOLDERS = new Set([
    'node_modules',
    'bower_components',
    'vendor',
    'venv',
    'site-packages',
    '__pycache__',
    'dist',
    'build',
    'out',
    'target',
    'obj',
    'coverage',
    'tmp',
    'temp',
]);

export interface ProjectScan {
    /** The folder of the app, from which all paths are shown */
    root: string;
    /** Absolute paths, those near the top of the project first */
    files: string[];
    isComplete: boolean;
}

/**
 * The repository, because the schema of an app is often in a folder beside
 * it, such as packages/db. Without one it is the folder of the app.
 */
const findProjectFolder = (root: string): string => {
    const home = homedir();
    for (let folder = root; ; folder = path.dirname(folder)) {
        // Some people keep their settings in a repository in this folder
        if (folder === home || folder === path.dirname(folder)) {
            return root;
        }
        if (existsSync(path.join(folder, '.git'))) {
            return folder;
        }
    }
};

export const scanProject = async (root: string): Promise<ProjectScan> => {
    const files: string[] = [];
    let folders = [findProjectFolder(root)];
    let entryCount = 0;

    for (let depth = 0; folders.length > 0; depth++) {
        const next: string[] = [];
        for (const folder of folders) {
            // Some folders belong to another user or are gone by now
            const entries = await readdir(folder, {
                withFileTypes: true,
            }).catch(() => []);
            entryCount += entries.length;
            for (const entry of entries) {
                const file = path.join(folder, entry.name);
                if (entry.isFile()) {
                    files.push(file);
                } else if (
                    entry.isDirectory() &&
                    !entry.name.startsWith('.') &&
                    !SKIPPED_FOLDERS.has(entry.name)
                ) {
                    next.push(file);
                }
            }
            if (entryCount > MAX_ENTRIES) {
                return { root, files, isComplete: false };
            }
        }
        if (depth === MAX_DEPTH && next.length > 0) {
            return { root, files, isComplete: false };
        }
        folders = next;
    }
    return { root, files, isComplete: true };
};

/** With slashes on every system, as people write paths in a project */
export const pathFrom = (root: string, file: string): string =>
    path.relative(root, file).split(path.sep).join('/') || '.';

export const readStart = async (
    file: string,
    bytes: number
): Promise<Buffer> => {
    const handle = await open(file, 'r');
    try {
        const { buffer, bytesRead } = await handle.read(
            Buffer.alloc(bytes),
            0,
            bytes,
            0
        );
        return buffer.subarray(0, bytesRead);
    } finally {
        await handle.close();
    }
};
