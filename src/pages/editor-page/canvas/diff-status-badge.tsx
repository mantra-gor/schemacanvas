import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { DiffStatus } from './diff-status';

const styles: Record<DiffStatus, string> = {
    added: 'border-added text-success',
    removed: 'border-removed text-danger',
    changed: 'border-changed text-warning',
};

/** Says it in words, on the upper edge of a table or an area. */
export const DiffStatusBadge: React.FC<{ status: DiffStatus }> = ({
    status,
}) => {
    const { t } = useTranslation();

    return (
        <span
            className={cn(
                'absolute -top-1 left-1/2 z-10 -translate-1/2 rounded-full border-2 bg-card px-2 text-2xs font-semibold whitespace-nowrap',
                styles[status]
            )}
        >
            {t(`canvas.diff_status.${status}`)}
        </span>
    );
};
