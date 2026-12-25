import type { IncomingMessage, ServerResponse } from 'node:http';
import net from 'node:net';
import { DEFAULT_ROUTE } from './config';
import type { Middleware } from './node';

// `schemacanvas run` loads this file into every Node process of the user's
// development server. All HTTP servers of Node, whatever framework started
// them, announce their requests with emit(), so this is the one place where
// the editor can answer in all of them.

const route = process.env.SCHEMACANVAS_ROUTE ?? DEFAULT_ROUTE;

let middleware: Promise<Middleware> | undefined;
const loadMiddleware = () =>
    (middleware ??= import('./index').then(({ schemaCanvas }) =>
        schemaCanvas({ root: process.env.SCHEMACANVAS_ROOT })
    ));

const isForEditor = ({ url = '' }: IncomingMessage): boolean => {
    const [pathname] = url.split(/[?#]/);
    return pathname === route || pathname.startsWith(`${route}/`);
};

const announced = new Set<number>();
const announce = (server: net.Server) => {
    const address = server.address();
    if (
        typeof address !== 'object' ||
        !address ||
        server.listenerCount('request') === 0 ||
        // Servers on a random port are for the framework, not for people
        /:0$/.test(
            (server as { _connectionKey?: string })._connectionKey ?? ''
        ) ||
        announced.has(address.port)
    ) {
        return;
    }
    announced.add(address.port);
    const protocol = 'setSecureContext' in server ? 'https' : 'http';
    // After the lines in which the framework prints its own address
    setTimeout(
        () =>
            console.log(
                `  ➜  SchemaCanvas: ${protocol}://localhost:${address.port}${route || '/'}`
            ),
        200
    ).unref();
};

type Emit = (this: net.Server, event: string, ...args: unknown[]) => boolean;
const prototype = net.Server.prototype as unknown as { emit: Emit };
const { emit } = prototype;

prototype.emit = function (event, ...args) {
    if (event === 'request' && isForEditor(args[0] as IncomingMessage)) {
        const [request, response] = args as [IncomingMessage, ServerResponse];
        const fail = (error: unknown) => {
            console.error('[schemacanvas]', error);
            response.statusCode = 500;
            response.end();
        };
        loadMiddleware().then(
            (answer) =>
                answer(request, response, (error) =>
                    error ? fail(error) : emit.call(this, event, ...args)
                ),
            fail
        );
        return true;
    }
    if (event === 'listening') {
        announce(this);
    }
    return emit.call(this, event, ...args);
};
