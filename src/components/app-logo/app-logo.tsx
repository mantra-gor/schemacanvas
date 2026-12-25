import React from 'react';
import { cn } from '@/lib/utils';
import { APP_NAME } from '@/lib/app-info';
import { logoShapes } from './logo-mark';

export interface AppLogoProps {
    className?: string;
    iconClassName?: string;
    iconOnly?: boolean;
}

const mark = logoShapes({
    tile: 'var(--color-logo)',
    line: 'var(--color-primary-foreground)',
    accent: 'var(--color-logo-accent)',
});

const [, firstWord, secondWord] = /^([A-Z][a-z]*)(.*)$/.exec(APP_NAME) ?? [
    '',
    APP_NAME,
    '',
];

export const AppLogo: React.FC<AppLogoProps> = ({
    className,
    iconClassName,
    iconOnly,
}) => (
    <span
        className={cn(
            'inline-flex items-center gap-2 text-[15px] tracking-tight text-foreground select-none',
            className
        )}
        role="img"
        aria-label={APP_NAME}
    >
        <svg
            viewBox="0 0 24 24"
            className={cn('size-6 shrink-0', iconClassName)}
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: mark }}
        />
        {iconOnly ? null : (
            <span aria-hidden="true">
                <span className="font-semibold">{firstWord}</span>
                <span className="font-normal opacity-75">{secondWord}</span>
            </span>
        )}
    </span>
);
