// @vitest-environment node
import {
    mkdtemp,
    readdir,
    readFile,
    rm,
    stat,
    utimes,
    writeFile,
} from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../config';
import { schemaCanvas } from '../index';

let root: string;
let server: Server | undefined;
let port: number;

const start = async (options = {}) => {
    const middleware = schemaCanvas({ root, ...options });
    server = createServer((request, response) =>
        middleware(request, response, (error) => {
            response.statusCode = error ? 500 : 418;
            response.end(String(error ?? 'the app of the user'));
        })
    );
    await new Promise<void>((resolve) =>
        server!.listen(0, 'localhost', resolve)
    );
    port = (server.address() as AddressInfo).port;
};

const editorHeaders = { 'x-schemacanvas': '1' };

const send = (
    method: string,
    url: string,
    body?: unknown,
    headers: Record<string, string> = editorHeaders
) =>
    new Promise<{ status: number; body: string }>((resolve, reject) => {
        const request = httpRequest(
            { host: 'localhost', port, method, path: url, headers },
            async (response) => {
                let text = '';
                for await (const chunk of response) text += chunk;
                resolve({ status: response.statusCode!, body: text });
            }
        );
        request.on('error', reject);
        request.end(body === undefined ? undefined : JSON.stringify(body));
    });

const api = '/schemadesign/api/diagrams';
const dir = () => path.join(root, 'schemadesign');
const fileNames = async () => (await readdir(dir())).sort();
const shop = {
    id: 'shop',
    name: 'Shop',
    databaseType: 'postgresql',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.123Z',
    tables: [
        { name: 'orders', id: 't1', y: 1, x: 2 },
        { name: 'items', id: 't2' },
    ],
};
const noChanges = { attributes: {}, put: {}, remove: {} };

beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'schemacanvas-'));
});

afterEach(async () => {
    vi.unstubAllEnvs();
    await new Promise((resolve) =>
        server ? server.close(resolve) : resolve(undefined)
    );
    server = undefined;
    await rm(root, { recursive: true, force: true });
});

describe('diagram files', () => {
    it('are made, read, changed, renamed and deleted', async () => {
        await start();
        expect(JSON.parse((await send('GET', api)).body)).toEqual({
            diagrams: [],
            problems: [],
        });
        expect((await send('POST', api, shop)).status).toBe(201);
        expect(await fileNames()).toEqual(['shop.schema.json']);
        expect(JSON.parse((await send('GET', `${api}/shop`)).body)).toEqual({
            ...shop,
            relationships: [],
            dependencies: [],
            areas: [],
            customTypes: [],
            notes: [],
        });

        const changed = await send('PATCH', `${api}/shop`, {
            attributes: {
                name: 'Web shop!',
                updatedAt: '2026-01-03T00:00:00.456Z',
            },
            put: { tables: [{ id: 't3', name: 'users' }] },
            remove: { tables: ['t1'] },
        });
        expect(JSON.parse(changed.body)).toEqual({
            previousUpdatedAt: shop.updatedAt,
        });
        expect(await fileNames()).toEqual(['web-shop.schema.json']);
        const [summary] = JSON.parse((await send('GET', api)).body).diagrams;
        expect(summary).toMatchObject({
            name: 'Web shop!',
            tableCount: 2,
            updatedAt: '2026-01-03T00:00:00.456Z',
        });

        expect((await send('DELETE', `${api}/shop`)).status).toBe(200);
        expect(await fileNames()).toEqual([]);
        expect((await send('GET', `${api}/shop`)).body).toBe('null');
        expect((await send('PATCH', `${api}/shop`, noChanges)).status).toBe(
            404
        );
    });

    it('have the same text for the same content, without a time', async () => {
        await start();
        await send('POST', api, shop);
        const file = path.join(dir(), 'shop.schema.json');
        const before = await readFile(file, 'utf8');
        expect(before).not.toContain('updatedAt');
        await send('PATCH', `${api}/shop`, {
            attributes: { updatedAt: '2026-02-01T00:00:00.000Z' },
            put: { tables: [{ y: 1, x: 2, id: 't1', name: 'orders' }] },
            remove: {},
        });
        expect(await readFile(file, 'utf8')).toBe(before);
        expect((await stat(file)).mtime.getUTCMonth()).toBe(1);
    });

    it('keep a name that was given by hand', async () => {
        await start();
        await send('POST', api, shop);
        const text = await readFile(path.join(dir(), 'shop.schema.json'));
        await rm(path.join(dir(), 'shop.schema.json'));
        await writeFile(path.join(dir(), 'main.schema.json'), text);
        await send('PATCH', `${api}/shop`, {
            ...noChanges,
            attributes: { name: 'Other' },
        });
        expect(await fileNames()).toEqual(['main.schema.json']);
    });

    it('never replace each other', async () => {
        await start();
        await send('POST', api, shop);
        await send('POST', api, { ...shop, id: 'b' });
        await send('POST', api, { ...shop, id: 'c', name: '../../x' });
        await send('POST', api, { ...shop, id: 'd', name: '!!!' });
        expect((await send('POST', api, shop)).status).toBe(409);
        expect(await fileNames()).toEqual([
            'diagram.schema.json',
            'shop-2.schema.json',
            'shop.schema.json',
            'x.schema.json',
        ]);
    });

    it('keep both sides of changes made at the same time', async () => {
        await start();
        await send('POST', api, { ...shop, tables: [] });
        await Promise.all(
            Array.from({ length: 20 }, (_, index) =>
                send('PATCH', `${api}/shop`, {
                    ...noChanges,
                    put: { tables: [{ id: `t${index}`, name: 'x' }] },
                })
            )
        );
        const { tables } = JSON.parse((await send('GET', `${api}/shop`)).body);
        expect(tables).toHaveLength(20);
    });

    it('report the version that a change was added to', async () => {
        await start();
        await send('POST', api, shop);
        const pulled = new Date('2026-05-05T05:05:05.005Z');
        await utimes(path.join(dir(), 'shop.schema.json'), pulled, pulled);
        const { body } = await send('PATCH', `${api}/shop`, noChanges);
        expect(JSON.parse(body).previousUpdatedAt).toBe(pulled.toISOString());
    });

    it('with a merge conflict are reported, not lost', async () => {
        await start();
        await send('POST', api, shop);
        await send('POST', api, { ...shop, id: 'b', name: 'B' });
        const file = path.join(dir(), 'shop.schema.json');
        await writeFile(file, '<<<<<<< HEAD\n{}');

        const { diagrams, problems } = JSON.parse(
            (await send('GET', api)).body
        );
        expect(diagrams).toHaveLength(1);
        expect(problems[0].file).toBe('shop.schema.json');
        const answer = await send('PATCH', `${api}/shop`, noChanges);
        expect(answer.status).toBe(409);
        expect(JSON.parse(answer.body).code).toBe('unreadable_file');
        expect(await readFile(file, 'utf8')).toContain('<<<<<<<');
        expect((await send('PATCH', `${api}/b`, noChanges)).status).toBe(200);
    });

    it('get the current time if none is given', async () => {
        await start();
        const { id, name, databaseType } = shop;
        const answer = await send('POST', api, { id, name, databaseType });
        expect(answer.status).toBe(201);
    });

    it('refuse content that is not a diagram', async () => {
        await start();
        expect((await send('POST', api, { id: 'x' })).status).toBe(400);
        expect((await send('PATCH', `${api}/x`, {})).status).toBe(400);
    });
});

describe('access', () => {
    it('leaves everything else to the app of the user', async () => {
        await start();
        for (const url of ['/', '/schemadesigner', '/%E0%A4%A', '/api']) {
            expect((await send('GET', url)).status).toBe(418);
        }
    });

    it('is off in production', async () => {
        await start();
        vi.stubEnv('NODE_ENV', 'production');
        expect((await send('GET', api)).status).toBe(418);
    });

    it('is refused to other websites', async () => {
        await start();
        expect((await send('POST', api, shop, {})).status).toBe(403);
        const crossSite = {
            ...editorHeaders,
            'sec-fetch-site': 'cross-site',
        };
        expect((await send('POST', api, shop, crossSite)).status).toBe(403);
    });

    it('is refused under an unknown host name', async () => {
        await start({ allowedHosts: ['my-app.test'] });
        const as = async (host: string) =>
            (await send('GET', api, undefined, { host })).status;
        expect(await as('evil.example')).toBe(403);
        expect(await as('localhost.evil.example')).toBe(403);
        expect(await as('192.168.0.5:3000')).toBe(403);
        expect(await as('my-app.test:3000')).toBe(200);
        expect(await as('app.localhost')).toBe(200);
        expect(await as('[::1]:3000')).toBe(200);
    });
});

describe('the schema of the project', () => {
    const project = '/schemadesign/api/project';

    it('is only for the editor', async () => {
        await start();
        await writeFile(path.join(root, 'a.sql'), 'CREATE TABLE a (id int)');
        const otherSite = { ...editorHeaders, 'sec-fetch-site': 'cross-site' };
        for (const headers of [{}, otherSite]) {
            const list = await send('GET', project, undefined, headers);
            expect(list.status).toBe(403);
            const read = await send(
                'POST',
                project,
                { id: 'sql:a.sql' },
                headers
            );
            expect(read.status).toBe(403);
        }
        const { body } = await send('GET', project);
        expect(JSON.parse(body).files).toMatchObject([{ id: 'sql:a.sql' }]);
    });

    it('is read, or the answer says why not', async () => {
        await start();
        await writeFile(path.join(root, 'a.sql'), 'CREATE TABLE a (id int)');
        const read = async (source: unknown) => {
            const { status, body } = await send('POST', project, source);
            return { status, ...JSON.parse(body) };
        };
        expect(await read({ id: 'sql:a.sql' })).toMatchObject({
            status: 200,
            text: 'CREATE TABLE a (id int)',
        });
        expect(await read({ id: 'sql:../a.sql' })).toMatchObject({
            status: 404,
        });
        expect(await read({ file: 'a.sql' })).toMatchObject({ status: 400 });
        expect(await read({ address: 'nothing' })).toMatchObject({
            status: 502,
            code: 'database_error',
        });
        expect((await send('DELETE', project)).status).toBe(405);
    });
});

describe('config', () => {
    it('has defaults', async () => {
        expect(await loadConfig({ root })).toEqual({
            root,
            route: '/schemadesign',
            dir: dir(),
            allowedHosts: [],
        });
    });

    it('comes from the file; options win', async () => {
        await writeFile(
            path.join(root, 'schemacanvas.config.mjs'),
            "export default { route: '/db/', dir: './database' };"
        );
        expect(await loadConfig({ root })).toMatchObject({
            route: '/db',
            dir: path.join(root, 'database'),
        });
        expect((await loadConfig({ root, route: '/x' })).route).toBe('/x');
    });

    it('with a mistake does not stop the app of the user', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        await writeFile(path.join(root, 'schemacanvas.config.json'), '{');
        await start();
        expect((await send('GET', '/')).status).toBe(418);
        const answer = await send('GET', '/schemadesign');
        expect(answer.status).toBe(500);
        expect(answer.body).toContain('schemacanvas.config.json');
        expect(log).toHaveBeenCalledTimes(1);
        log.mockRestore();
    });

    it('says what is wrong', async () => {
        const file = path.join(root, 'schemacanvas.config.json');
        await writeFile(file, '{"path": "/x"}');
        await expect(loadConfig({ root })).rejects.toThrow(
            'schemacanvas.config.json: there is no setting "path"'
        );
        await writeFile(file, '{"route": "x\\"><script>"}');
        await expect(loadConfig({ root })).rejects.toThrow('"route"');
    });
});
