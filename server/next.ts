import { createHandler } from './handler';

const handler = createHandler();

const answer = async (request: Request): Promise<Response> => {
    const { pathname } = new URL(request.url);
    const result = await handler.handle({
        method: request.method,
        url: pathname,
        header: (name) => request.headers.get(name) ?? undefined,
        json: () => request.json(),
    });
    if (!result) {
        const isProduction = process.env.NODE_ENV === 'production';
        return new Response(
            isProduction
                ? 'Not found'
                : 'The folder of this route and "route" in schemacanvas.config have to be the same.',
            { status: 404 }
        );
    }
    return new Response(
        request.method === 'HEAD' ? null : (result.body as BodyInit),
        { status: result.status, headers: result.headers }
    );
};

export {
    answer as GET,
    answer as HEAD,
    answer as POST,
    answer as PATCH,
    answer as DELETE,
};
