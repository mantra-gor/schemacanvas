import React from 'react';
import type { useSortable } from '@dnd-kit/sortable';
import { GripVertical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { focusRing } from '@/components/styles';
import { cn } from '@/lib/utils';

export type DragHandleProps = Pick<
    ReturnType<typeof useSortable>,
    'attributes' | 'listeners'
> & {
    className?: string;
};

export const DragHandle: React.FC<DragHandleProps> = ({
    attributes,
    listeners,
    className,
}) => {
    const { t } = useTranslation();

    return (
        <button
            type="button"
            className={cn(
                'flex shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-muted-foreground hover:text-foreground active:cursor-grabbing',
                focusRing,
                className
            )}
            {...attributes}
            {...listeners}
            aria-label={t('side_panel.reorder')}
            title={t('side_panel.reorder')}
        >
            <GripVertical className="size-3.5" />
        </button>
    );
};
