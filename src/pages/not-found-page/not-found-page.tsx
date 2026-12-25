import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/button/button';
import { LocalConfigProvider } from '@/context/local-config-context/local-config-provider';
import { ThemeProvider } from '@/context/theme-context/theme-provider';

// The editor mounts its own providers, so this route needs the theme ones too.
export const NotFoundPage: React.FC = () => {
    const { t } = useTranslation();

    return (
        <LocalConfigProvider>
            <ThemeProvider>
                <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center text-foreground">
                    <p className="text-7xl font-extrabold tracking-tight lg:text-9xl">
                        404
                    </p>
                    <h1 className="text-3xl font-bold tracking-tight">
                        {t('not_found_page.title')}
                    </h1>
                    <p className="max-w-md text-muted-foreground">
                        {t('not_found_page.description')}
                    </p>
                    <Button asChild>
                        <Link to="/">{t('not_found_page.go_home')}</Link>
                    </Button>
                </main>
            </ThemeProvider>
        </LocalConfigProvider>
    );
};
