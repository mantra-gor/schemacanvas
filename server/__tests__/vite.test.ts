// @vitest-environment node
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer, type ViteDevServer } from 'vite';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import schemaCanvas from '../vite';

let root: string;
let server: ViteDevServer | undefined;

const start = async (config: string) => {
    await writeFile(path.join(root, 'schemacanvas.config.json'), config);
    await writeFile(path.join(root, 'index.html'), '<p>the app of the user');
    server = await createServer({
        root,
        configFile: false,
        logLevel: 'silent',
        plugins: [schemaCanvas()],
        server: { host: 'localhost', port: 0 },
    });
    await server.listen();
    const { port } = server.httpServer!.address() as AddressInfo;
    return async (url: string) => {
        const response = await fetch(`http://localhost:${port}${url}`);
        return { status: response.status, body: await response.text() };
    };
};

beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'schemacanvas-vite-'));
});

afterEach(async () => {
    vi.restoreAllMocks();
    await server?.close();
    await rm(root, { recursive: true, force: true });
});

it('adds the editor to the development server', async () => {
    const get = await start('{ "route": "/db" }');
    expect((await get('/')).body).toContain('the app of the user');
    expect(await get('/db/api/diagrams')).toEqual({
        status: 200,
        body: '{"problems":[],"diagrams":[]}',
    });
});

it('starts with a mistake in the config, and says once what is wrong', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const get = await start('{ "rout": "/db" }');
    const message =
        '[schemacanvas] schemacanvas.config.json: there is no setting "rout"';

    expect((await get('/')).body).toContain('the app of the user');
    expect(await get('/schemadesign')).toEqual({ status: 500, body: message });
    expect(log.mock.calls).toEqual([[message]]);
});
