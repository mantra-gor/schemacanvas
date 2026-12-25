import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { loadConfig } from './config';
import { createHandler } from './handler';
import { toMiddleware } from './node';
import { run } from './run';
import { init, remove } from './setup';

const HELP = `Usage:
  schemacanvas init            Add the editor to the project in this folder
  schemacanvas remove          Take it out again; your diagrams stay
  schemacanvas run <command>   Start your development server with the editor in it
  schemacanvas [--port 4200]   Start the editor on a server of its own
`;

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
    // What follows "run" is for the command, "--port" and "--help" included
    if (process.argv[2] === 'run' && process.argv.length > 3) {
        const registerFile = new URL('./register.cjs', import.meta.url);
        await run(process.argv.slice(3), fileURLToPath(registerFile));
        return;
    }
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
    } else if (positionals.join() === 'init') {
        process.exitCode = (await init()) ? 0 : 1;
    } else if (positionals.join() === 'remove') {
        process.exitCode = (await remove()) ? 0 : 1;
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
