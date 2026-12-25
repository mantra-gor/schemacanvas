import { writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { CONFIG_FILES, findConfigFile, loadConfig } from './config';
import { createHandler } from './handler';
import { toMiddleware } from './node';

const HELP = `Usage:
  schemacanvas [--port 4200]   Open the schema editor on its own server
  schemacanvas init            Create schemacanvas.config.mjs
`;

const CONFIG = `import { defineConfig } from '@mantra-gor/schemacanvas';

export default defineConfig({
    // The address of the editor on your development server
    route: '/schemadesign',
    // The folder with your diagrams, one file each. Commit it.
    dir: './schemadesign',
});
`;

const init = async () => {
    const existing = findConfigFile(process.cwd());
    if (existing) {
        console.log(`${path.basename(existing)} already exists.`);
        return;
    }
    const name = CONFIG_FILES.find((file) => file.endsWith('.mjs'))!;
    await writeFile(path.resolve(name), CONFIG, { flag: 'wx' });
    console.log(`Created ${name}. Next, add the editor to your server:
https://www.npmjs.com/package/@mantra-gor/schemacanvas#add-it-to-your-server`);
};

const serve = async (port: number) => {
    const { route, dir } = await loadConfig();
    const middleware = toMiddleware(createHandler());
    const home = route || '/';

    const server = createServer((request, response) =>
        middleware(request, response, (error) => {
            if (error) {
                console.error(error);
                response.writeHead(500).end();
            } else {
                response.writeHead(302, { Location: home }).end();
            }
        })
    );
    server.on('error', (error: NodeJS.ErrnoException) => {
        console.error(
            error.code === 'EADDRINUSE'
                ? `Port ${port} is in use. Choose another one with --port.`
                : error.message
        );
        process.exitCode = 1;
    });
    server.listen(port, 'localhost', () => {
        const address = server.address();
        const usedPort = typeof address === 'object' ? address?.port : port;
        console.log(`SchemaCanvas: http://localhost:${usedPort}${home}`);
        console.log(`Diagrams:     ${dir}`);
    });
};

const main = async () => {
    const { values, positionals } = parseArgs({
        allowPositionals: true,
        options: {
            port: { type: 'string', short: 'p', default: '4200' },
            help: { type: 'boolean', short: 'h' },
        },
    });
    const port = Number(values.port);
    if (values.help) {
        console.log(HELP);
    } else if (positionals[0] === 'init') {
        await init();
    } else if (
        positionals.length > 0 ||
        !Number.isInteger(port) ||
        port < 0 ||
        port > 65535
    ) {
        console.error(HELP);
        process.exitCode = 1;
    } else if (process.env.NODE_ENV === 'production') {
        console.error('SchemaCanvas does not run with NODE_ENV=production.');
        process.exitCode = 1;
    } else {
        await serve(port);
    }
};

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
});
