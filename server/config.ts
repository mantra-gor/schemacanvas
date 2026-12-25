import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export interface SchemaCanvasConfig {
    route?: string;
    dir?: string;
    allowedHosts?: string[];
}

export interface SchemaCanvasOptions extends SchemaCanvasConfig {
    root?: string;
}

export interface ResolvedConfig {
    /** Absolute path of the folder of the app */
    root: string;
    /** Without a slash at the end; empty for the root of the site */
    route: string;
    /** Absolute path of the folder with the diagram files */
    dir: string;
    allowedHosts: string[];
}

export const CONFIG_FILES = ['ts', 'mts', 'js', 'mjs', 'cjs', 'json'].map(
    (extension) => `schemacanvas.config.${extension}`
);

export const DEFAULT_ROUTE = '/schemadesign';
const DEFAULT_DIR = 'schemadesign';

export const findConfigFile = (root: string): string | undefined =>
    CONFIG_FILES.map((name) => path.join(root, name)).find((file) =>
        existsSync(file)
    );

const readConfigFile = async (file: string): Promise<unknown> => {
    if (file.endsWith('.json')) {
        return JSON.parse(await readFile(file, 'utf8'));
    }
    const module = await import(
        /* webpackIgnore: true */ /* turbopackIgnore: true */
        pathToFileURL(file).href
    );
    // A CommonJS file that was compiled from TypeScript has two of them
    return module.default?.default ?? module.default;
};

const checkConfig = (config: unknown): SchemaCanvasConfig => {
    if (typeof config !== 'object' || config === null) {
        throw new Error('it has to export an object as its default export');
    }
    const { route, dir, allowedHosts, ...unknown } =
        config as SchemaCanvasOptions & Record<string, unknown>;
    delete unknown.root;
    const [unknownKey] = Object.keys(unknown);
    if (unknownKey) {
        throw new Error(`there is no setting "${unknownKey}"`);
    }
    if (
        route !== undefined &&
        (typeof route !== 'string' || !/^\/[\w\-./~]*$/.test(route))
    ) {
        throw new Error('"route" has to be a path such as "/schemadesign"');
    }
    if (dir !== undefined && (typeof dir !== 'string' || !dir)) {
        throw new Error('"dir" has to be the path of a folder');
    }
    if (
        allowedHosts !== undefined &&
        !(
            Array.isArray(allowedHosts) &&
            allowedHosts.every((host) => typeof host === 'string')
        )
    ) {
        throw new Error('"allowedHosts" has to be a list of host names');
    }
    return { route, dir, allowedHosts };
};

/** Options given in code win over the config file. */
export const loadConfig = async (
    options: SchemaCanvasOptions = {}
): Promise<ResolvedConfig> => {
    const root = path.resolve(options.root ?? process.cwd());
    const file = findConfigFile(root);

    let fromFile: SchemaCanvasConfig = {};
    if (file) {
        try {
            fromFile = checkConfig(await readConfigFile(file));
        } catch (error) {
            const reason =
                error instanceof Error ? error.message : String(error);
            const hint =
                /Unknown file extension|outside a module|Unexpected token 'export'/.test(
                    reason
                )
                    ? '. Node cannot load this kind of file here; name it schemacanvas.config.mjs and leave out types'
                    : '';
            throw new Error(`${path.basename(file)}: ${reason}${hint}`);
        }
    }
    const given = checkConfig(options);

    return {
        root,
        route: (given.route ?? fromFile.route ?? DEFAULT_ROUTE).replace(
            /\/+$/,
            ''
        ),
        dir: path.resolve(root, given.dir ?? fromFile.dir ?? DEFAULT_DIR),
        allowedHosts: given.allowedHosts ?? fromFile.allowedHosts ?? [],
    };
};
