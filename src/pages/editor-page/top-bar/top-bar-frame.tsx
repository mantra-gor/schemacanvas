import React from 'react';

/** The dark bar. Its contents use the dark theme, also in the light one. */
export const TopBarFrame: React.FC<React.PropsWithChildren> = ({
    children,
}) => (
    <header className="shrink-0 bg-topbar md:rounded-xl">
        <div className="dark flex h-12 min-w-0 items-center gap-1 px-2 text-foreground">
            {children}
        </div>
    </header>
);
