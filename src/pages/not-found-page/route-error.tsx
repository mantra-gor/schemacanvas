import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouteError } from 'react-router-dom';
import { Button } from '@/components/button/button';
import { LocalConfigProvider } from '@/context/local-config-context/local-config-provider';
import { ThemeProvider } from '@/context/theme-context/theme-provider';

/**
 * Shown when rendering crashes or a code chunk cannot be loaded, for example
 * when a new version was deployed while the page was open.
 */
export const RouteError: React.FC = () => {
    const { t } = useTranslation();
    const error = useRouteError();

    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <LocalConfigProvider>
            <ThemeProvider>
                <main
                    role="alert"
                    className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center text-foreground"
                >
                    <h1 className="text-3xl font-bold tracking-tight">
                        {t('route_error.title')}
                    </h1>
                    <p className="max-w-md text-muted-foreground">
                        {t('route_error.description')}
                    </p>
                    <pre className="max-w-full text-sm whitespace-pre-wrap text-muted-foreground select-text">
                        {error instanceof Error ? error.message : String(error)}
                    </pre>
                    <Button onClick={() => window.location.reload()}>
                        {t('route_error.reload')}
                    </Button>
                </main>
            </ThemeProvider>
        </LocalConfigProvider>
    );
};
