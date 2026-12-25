type RouteHandler = (request: Request) => Promise<Response>;

export declare const GET: RouteHandler;
export declare const HEAD: RouteHandler;
export declare const POST: RouteHandler;
export declare const PATCH: RouteHandler;
export declare const DELETE: RouteHandler;
