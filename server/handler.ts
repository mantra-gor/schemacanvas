import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { DiagramChanges } from '../src/context/storage-context/diagram-changes';
import type { Diagram } from '../src/lib/domain/diagram';
import type { ResolvedConfig, SchemaCanvasOptions } from './config';
import { DEFAULT_ROUTE, loadConfig } from './config';
import {
    DiagramExistsError,
    DiagramFiles,
    UnreadableFilesError,
} from './diagram-files';

export interface HandlerRequest {
    method: string;
    /** Path and query as the browser sent them */
    url: string;
    header: (name: string) => string | undefined;
    json: () => Promise<unknown>;
}

export interface HandlerResponse {
    status: number;
    headers: Record<string, string>;
    body: string | Uint8Array;
}

/** Set by build.mjs: where the built editor is */
declare const APP_DIR: string;

const contentTypes: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf',
};

const contentSecurityPolicy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
].join('; ');

const commonHeaders = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
};

const text = (status: number, body: string): HandlerResponse => ({
    status,
    headers: {
        ...commonHeaders,
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
    },
    body,
});

const json = (status: number, body: unknown): HandlerResponse => ({
    status,
    headers: {
        ...commonHeaders,
        'Content-Type': contentTypes['.json'],
        'Cache-Control': 'no-store',
    },
    body: JSON.stringify(body),
});

const failure = (status: number, code: string, message: string) =>
    json(status, { code, message });

const hostNameOf = (host: string): string =>
    host
        .toLowerCase()
        .replace(/:\d+$/, '')
        .replace(/^\[|\]$/g, '');

const isAllowedHost = (host: string, allowedHosts: string[]): boolean => {
    const name = hostNameOf(host);
    return (
        name === 'localhost' ||
        name.endsWith('.localhost') ||
        name === '::1' ||
        /^127(\.\d{1,3}){3}$/.test(name) ||
        allowedHosts.some((allowed) => hostNameOf(allowed) === name)
    );
};

/** Other websites can send requests to localhost too; those must not write. */
const isFromEditor = ({ header }: HandlerRequest): boolean =>
    // Browsers let another site send this header only if the server agrees
    header('x-schemacanvas') === '1' &&
    ['same-origin', undefined].includes(header('sec-fetch-site'));

const reviveDates = <T extends object>(value: T): T => {
    const result = { ...value } as Record<string, unknown>;
    for (const key of ['createdAt', 'updatedAt']) {
        if (key in result) {
            const date = new Date(result[key] as string);
            if (isNaN(date.getTime())) {
                throw new SyntaxError(`"${key}" is not a date`);
            }
            result[key] = date;
        }
    }
    return result as T;
};

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** The schema that the project already has: GET lists where, POST reads it */
const handleProject = async (
    request: HandlerRequest,
    root: string
): Promise<HandlerResponse> => {
    // A file of its own (scripts/build.mjs), as most requests do not need it
    const { DatabaseError, listSources, readSource } =
        await import('./project');
    if (request.method === 'GET') {
        return json(200, await listSources(root));
    }
    if (request.method !== 'POST') {
        return failure(405, 'bad_request', `${request.method} is not possible`);
    }
    const source = await request.json();
    if (
        !isObject(source) ||
        ![source.id, source.address].some((value) => typeof value === 'string')
    ) {
        return failure(400, 'bad_request', 'This is not a source');
    }
    try {
        const schema = await readSource(root, source);
        return schema
            ? json(200, schema)
            : failure(404, 'not_found', 'This source does not exist any more');
    } catch (error) {
        if (error instanceof DatabaseError) {
            return failure(502, 'database_error', error.message);
        }
        throw error;
    }
};

const handleApi = async (
    request: HandlerRequest,
    apiPath: string,
    files: DiagramFiles,
    root: string
): Promise<HandlerResponse> => {
    const { method } = request;
    const isAboutProject = apiPath === '/project';
    if ((method !== 'GET' || isAboutProject) && !isFromEditor(request)) {
        return failure(403, 'forbidden', 'Only the editor may do this');
    }
    if (isAboutProject) {
        return handleProject(request, root);
    }

    if (apiPath === '/diagrams' && method === 'GET') {
        const { diagrams, problems } = await files.list();
        return json(200, {
            problems,
            diagrams: diagrams.map((diagram) => ({
                id: diagram.id,
                name: diagram.name,
                databaseType: diagram.databaseType,
                databaseEdition: diagram.databaseEdition,
                createdAt: diagram.createdAt,
                updatedAt: diagram.updatedAt,
                tableCount: diagram.tables?.length ?? 0,
            })),
        });
    }

    if (apiPath === '/diagrams' && method === 'POST') {
        const diagram = await request.json();
        if (
            !isObject(diagram) ||
            ![diagram.id, diagram.name, diagram.databaseType].every(
                (value) => typeof value === 'string' && value
            )
        ) {
            return failure(400, 'bad_request', 'This is not a diagram');
        }
        await files.add(
            reviveDates({
                createdAt: new Date(),
                updatedAt: new Date(),
                ...diagram,
            } as unknown as Diagram)
        );
        return json(201, {});
    }

    const id = /^\/diagrams\/([^/]+)$/.exec(apiPath)?.[1];
    if (!id) {
        return failure(404, 'not_found', 'There is nothing at this address');
    }
    const missing = () =>
        failure(404, 'diagram_missing', 'This diagram does not exist');

    switch (method) {
        case 'GET': {
            const diagram = await files.get(id);
            // Not an error: the editor asks whether the file still exists
            return json(200, diagram ?? null);
        }
        case 'PATCH': {
            const changes = await request.json();
            if (
                !isObject(changes) ||
                !['attributes', 'put', 'remove'].every((key) =>
                    isObject(changes[key])
                )
            ) {
                return failure(400, 'bad_request', 'These are not changes');
            }
            const { attributes, put, remove } =
                changes as unknown as DiagramChanges;
            const previousUpdatedAt = await files.change(id, {
                attributes: reviveDates(attributes),
                put,
                remove,
            });
            return previousUpdatedAt
                ? json(200, { previousUpdatedAt })
                : missing();
        }
        case 'DELETE':
            await files.remove(id);
            return json(200, {});
        default:
            return failure(405, 'bad_request', `${method} is not possible`);
    }
};

const answerApi = async (
    request: HandlerRequest,
    apiPath: string,
    files: DiagramFiles,
    root: string
): Promise<HandlerResponse> => {
    try {
        return await handleApi(request, apiPath, files, root);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (error instanceof SyntaxError) {
            return failure(400, 'bad_request', message);
        }
        if (error instanceof DiagramExistsError) {
            return failure(409, 'exists', message);
        }
        if (error instanceof UnreadableFilesError) {
            return failure(409, 'unreadable_file', message);
        }
        console.error('[schemacanvas]', error);
        return failure(500, 'file_error', message);
    }
};

const answerPage = async (
    pagePath: string,
    route: string
): Promise<HandlerResponse> => {
    const file = path.join(APP_DIR, pagePath);
    const isAsset = pagePath.startsWith('/assets/');
    const type = contentTypes[path.extname(file)];

    if (
        type &&
        file.startsWith(APP_DIR + path.sep) &&
        !file.endsWith('.html')
    ) {
        try {
            return {
                status: 200,
                headers: {
                    ...commonHeaders,
                    'Content-Type': type,
                    // The names of these files contain a hash of their content
                    'Cache-Control': isAsset
                        ? 'public, max-age=31536000, immutable'
                        : 'no-cache',
                },
                body: await readFile(file),
            };
        } catch {
            // Not a file of the editor
        }
    }
    if (isAsset) {
        return text(404, 'Not found');
    }

    // Every other address is a page of the editor, which has its own router
    const html = await readFile(path.join(APP_DIR, 'index.html'), 'utf8');
    return {
        status: 200,
        headers: {
            ...commonHeaders,
            'Content-Type': contentTypes['.html'],
            'Cache-Control': 'no-store',
            'Content-Security-Policy': contentSecurityPolicy,
        },
        body: html
            .replace(/(src|href)="\.\//g, `$1="${route}/`)
            .replace(
                '<meta name="schemacanvas-route" content=""',
                `<meta name="schemacanvas-route" content="${route}"`
            ),
    };
};

export interface Handler {
    /** Rejects when the config has a mistake, which is then in the log. */
    config: () => Promise<ResolvedConfig>;
    /** Resolves with nothing for a request that belongs to somebody else. */
    handle: (request: HandlerRequest) => Promise<HandlerResponse | undefined>;
}

export const createHandler = (options: SchemaCanvasOptions = {}): Handler => {
    let loaded:
        | Promise<{ config: ResolvedConfig; files: DiagramFiles }>
        | undefined;
    const load = () =>
        (loaded ??= loadConfig(options).then(
            (config) => ({ config, files: new DiagramFiles(config.dir) }),
            (error) => {
                const message = `[schemacanvas] ${error instanceof Error ? error.message : error}`;
                console.error(message);
                throw new Error(message);
            }
        ));

    return {
        config: async () => (await load()).config,

        handle: async (request) => {
            // The editor writes files and has no sign-in
            if (process.env.NODE_ENV === 'production') {
                return undefined;
            }

            let pathname: string;
            try {
                pathname = decodeURIComponent(request.url.split(/[?#]/)[0]);
            } catch {
                return undefined;
            }
            const isBelow = (route: string) =>
                pathname === route || pathname.startsWith(`${route}/`);

            let config: ResolvedConfig;
            let files: DiagramFiles;
            try {
                ({ config, files } = await load());
            } catch (error) {
                // A mistake in the config must not stop the app of the user
                return isBelow(options.route ?? DEFAULT_ROUTE)
                    ? text(500, (error as Error).message)
                    : undefined;
            }
            const { route } = config;
            if (!isBelow(route)) {
                return undefined;
            }

            const host = request.header('host') ?? '';
            if (!isAllowedHost(host, config.allowedHosts)) {
                return text(
                    403,
                    `SchemaCanvas only answers on localhost. To open it as "${hostNameOf(host)}", add that name to "allowedHosts" in schemacanvas.config.`
                );
            }

            const rest = pathname.slice(route.length) || '/';
            if (rest === '/api' || rest.startsWith('/api/')) {
                return answerApi(
                    request,
                    rest.slice('/api'.length),
                    files,
                    config.root
                );
            }
            return request.method === 'GET' || request.method === 'HEAD'
                ? answerPage(rest, route)
                : text(405, 'Method not allowed');
        },
    };
};
