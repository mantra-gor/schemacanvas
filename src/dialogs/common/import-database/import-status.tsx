import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { focusRing } from '@/components/styles';
import { cn } from '@/lib/utils';
import type { ImportValidation } from './import-validation';

const TONES: Record<string, { icon: LucideIcon; className: string }> = {
    success: { icon: CircleCheck, className: 'text-success' },
    warning: {
        icon: TriangleAlert,
        className: 'bg-warning/10 text-warning',
    },
    danger: { icon: CircleAlert, className: 'bg-danger/10 text-danger' },
};

const StatusLine: React.FC<
    React.PropsWithChildren<{
        tone: keyof typeof TONES;
        role?: 'alert' | 'status';
    }>
> = ({ tone, role = 'status', children }) => {
    const { icon: Icon, className } = TONES[tone];
    return (
        <div
            role={role}
            className={cn(
                'flex max-h-36 shrink-0 gap-2.5 overflow-y-auto overscroll-contain border-t px-3 py-2.5 text-[13px]',
                className
            )}
        >
            <Icon className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0 flex-1 wrap-break-word">{children}</div>
        </div>
    );
};

const MAX_ERRORS = 3;

export interface ImportStatusProps {
    validation: ImportValidation | null;
    errorMessage: string;
    onGoToLine: (line: number) => void;
}

/** Tells below the editor what the text in it would bring into the diagram. */
export const ImportStatus: React.FC<ImportStatusProps> = ({
    validation,
    errorMessage,
    onGoToLine,
}) => {
    const { t } = useTranslation();
    const errors = validation?.errors ?? [];

    if (errors.length > 0) {
        const more = errors.length - MAX_ERRORS;
        return (
            <StatusLine tone="danger" role="alert">
                <ul className="flex flex-col gap-1">
                    {errors.slice(0, MAX_ERRORS).map((error, index) => (
                        <li key={index}>
                            <button
                                type="button"
                                onClick={() => onGoToLine(error.line)}
                                className={cn(
                                    'rounded-xs font-medium underline underline-offset-2 hover:no-underline',
                                    focusRing
                                )}
                            >
                                {t('new_diagram_dialog.import_database.line', {
                                    line: error.line,
                                })}
                            </button>
                            : {error.message}
                            {error.suggestion ? (
                                <p className="font-medium">
                                    {error.suggestion}
                                </p>
                            ) : null}
                        </li>
                    ))}
                </ul>
                {more > 0 ? (
                    <p className="mt-1 font-medium">
                        {t('new_diagram_dialog.import_database.more_errors', {
                            count: more,
                        })}
                    </p>
                ) : null}
            </StatusLine>
        );
    }

    if (errorMessage) {
        return (
            <StatusLine tone="danger" role="alert">
                <p className="whitespace-pre-line">{errorMessage}</p>
            </StatusLine>
        );
    }

    if (!validation) return null;

    const counts = [
        ['tables', validation.tableCount],
        ['columns', validation.columnCount],
        ['relationships', validation.relationshipCount],
        ['views', validation.viewCount],
    ] as const;
    const warnings = [
        ...new Set(validation.warnings.map(({ message }) => message)),
    ].filter(
        // The counts say it already
        (message) => !/^Found .* to import\.$/.test(message)
    );
    const wasAutoFixed = warnings.some((message) =>
        message.includes('Auto-fixed')
    );

    return (
        <>
            <StatusLine tone="success">
                <span className="mr-3 font-medium">
                    {t(
                        wasAutoFixed
                            ? 'new_diagram_dialog.import_database.auto_fixed'
                            : 'new_diagram_dialog.import_database.status.ready'
                    )}
                </span>
                <span className="inline-flex flex-wrap gap-x-3 text-foreground tabular-nums">
                    {counts.map(([key, number]) =>
                        number ? (
                            <span key={key}>
                                {t(
                                    `new_diagram_dialog.import_database.status.${key}`,
                                    { number }
                                )}
                            </span>
                        ) : null
                    )}
                </span>
            </StatusLine>
            {warnings.length > 0 ? (
                <StatusLine tone="warning">
                    <p className="font-medium">
                        {t(
                            'new_diagram_dialog.import_database.status.warnings',
                            { number: warnings.length }
                        )}
                    </p>
                    <ul className="ml-4 list-disc text-xs">
                        {warnings.map((message) => (
                            <li key={message}>{message}</li>
                        ))}
                    </ul>
                </StatusLine>
            ) : null}
        </>
    );
};
