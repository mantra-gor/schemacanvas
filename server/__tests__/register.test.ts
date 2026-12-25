// @vitest-environment node
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type RequestListener, type Server } from 'node:http';
import net, { type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let root: string;
let server: Server;
let printed: string[];

const start = async (port: number, app: RequestListener) => {
    server = createServer(app);
    await new Promise<void>((resolve) => server.listen(port, resolve));
    const address = server.address() as AddressInfo;
    return async (url: string, init?: RequestInit) => {
        const response = await fetch(
            `http://localhost:${address.port}${url}`,
            init
        );
        return `${response.status} ${await response.text()}`;
    };
};

const freePort = async () => {
    const probe = net.createServer();
    await new Promise<void>((resolve) => probe.listen(0, resolve));
    const { port } = probe.address() as AddressInfo;
    await new Promise((resolve) => probe.close(resolve));
    return port;
};

beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'schemacanvas-register-'));
    await writeFile(
        path.join(root, 'schemacanvas.config.json'),
        '{ "route": "/db" }'
    );
    printed = [];
    vi.spyOn(console, 'log').mockImplementation((text) => {
        printed.push(text);
    });
    vi.stubEnv('SCHEMACANVAS_ROOT', root);
    vi.stubEnv('SCHEMACANVAS_ROUTE', '/db');
    vi.resetModules();
    await import('../register');
});

afterEach(async () => {
    delete (net.Server.prototype as Partial<net.Server>).emit;
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await rm(root, { recursive: true, force: true });
});

it('answers for the editor and leaves everything else to the app', async () => {
    const get = await start(0, async (request, response) => {
        let body = '';
        for await (const chunk of request) body += chunk;
        response.end(`app ${request.url} ${body}`);
    });
    expect(await get('/db/api/diagrams')).toBe(
        '200 {"problems":[],"diagrams":[]}'
    );
    expect(await get('/dbx')).toBe('200 app /dbx ');
    expect(await get('/?a=/db')).toBe('200 app /?a=/db ');
    expect(await get('/save', { method: 'POST', body: 'text' })).toBe(
        '200 app /save text'
    );
});

it('gives requests to the app when NODE_ENV is production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const get = await start(0, (_, response) => response.end('app'));
    expect(await get('/db/api/diagrams')).toBe('200 app');
});

it('prints the address once, but not for servers on a random port', async () => {
    const wait = () => new Promise((resolve) => setTimeout(resolve, 300));
    await start(0, (_, response) => response.end());
    await wait();
    expect(printed).toEqual([]);
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));

    const port = await freePort();
    await start(port, (_, response) => response.end());
    await wait();
    expect(printed).toEqual([`  ➜  SchemaCanvas: http://localhost:${port}/db`]);
});
