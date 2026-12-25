import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Handler } from './handler';

type Request = IncomingMessage & { originalUrl?: string; body?: unknown };

const readJson = async (request: Request): Promise<unknown> => {
    // A body parser that runs earlier, such as express.json(), has read it
    if (request.readableEnded) {
        return typeof request.body === 'string' || Buffer.isBuffer(request.body)
            ? JSON.parse(request.body.toString())
            : request.body;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of request) {
        chunks.push(chunk as Buffer);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
};

export type Middleware = (
    request: IncomingMessage,
    response: ServerResponse,
    next: (error?: unknown) => void
) => void;

/** For everything that takes middleware like Express does */
export const toMiddleware =
    ({ handle }: Handler): Middleware =>
    (request: Request, response, next) => {
        handle({
            method: request.method ?? 'GET',
            // Express removes the path that the middleware is mounted on
            url: request.originalUrl ?? request.url ?? '/',
            header: (name) => {
                const value =
                    request.headers[name] ??
                    // HTTP/2, which Vite uses for https, has no "host"
                    (name === 'host'
                        ? request.headers[':authority']
                        : undefined);
                return Array.isArray(value) ? value[0] : value;
            },
            json: () => readJson(request),
        }).then((answer) => {
            if (!answer) {
                next();
                return;
            }
            response.statusCode = answer.status;
            for (const [name, value] of Object.entries(answer.headers)) {
                response.setHeader(name, value);
            }
            response.end(request.method === 'HEAD' ? undefined : answer.body);
        }, next);
    };
