import React from 'react';
import type { RouteObject } from 'react-router-dom';
import { createBrowserRouter } from 'react-router-dom';
import { APP_ROUTE } from './lib/app-route';
import { RouteError } from './pages/not-found-page/route-error';

const routes: RouteObject[] = [
    ...['', 'diagrams/:diagramId'].map((path) => ({
        path,
        async lazy() {
            const { EditorPage } =
                await import('./pages/editor-page/editor-page');

            return {
                element: <EditorPage />,
            };
        },
    })),
    {
        path: '*',
        async lazy() {
            const { NotFoundPage } =
                await import('./pages/not-found-page/not-found-page');
            return {
                element: <NotFoundPage />,
            };
        },
    },
];

export const router = createBrowserRouter(
    [
        {
            errorElement: <RouteError />,
            // Nothing to show while the first route's code loads
            hydrateFallbackElement: <></>,
            children: routes,
        },
    ],
    { basename: APP_ROUTE || '/' }
);
