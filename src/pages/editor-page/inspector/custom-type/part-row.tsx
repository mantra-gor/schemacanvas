import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { X } from 'lucide-react';
import { DragHandle } from '@/components/drag-handle/drag-handle';
import { useDiagram } from '@/hooks/use-diagram';
import { cn } from '@/lib/utils';
import { IconButton } from '../parts/icon-button';

export interface PartRowProps {
    id: string;
    removeLabel: string;
    onRemove: () => void;
    children: React.ReactNode;
}

/** A value of an enum or a field of a composite type. */
export const PartRow: React.FC<PartRowProps> = ({
    id,
    removeLabel,
    onRemove,
    children,
}) => {
    const { readonly } = useDiagram();
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id, disabled: readonly });

    return (
        <li
            ref={setNodeRef}
            style={{
                transform: transform
                    ? `translateY(${transform.y}px)`
                    : undefined,
                transition,
            }}
            className={cn(
                'group/row flex h-9 items-center rounded-lg border border-transparent max-md:h-11',
                isDragging && 'relative z-10 border-border bg-card shadow-lg'
            )}
        >
            {readonly ? null : (
                <DragHandle
                    attributes={attributes}
                    listeners={listeners}
                    className="h-full w-4 opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 max-md:w-7 max-md:opacity-100"
                />
            )}
            {children}
            {readonly ? null : (
                <IconButton
                    icon={X}
                    label={removeLabel}
                    className="opacity-60 group-hover/row:opacity-100 hover:text-danger focus-visible:opacity-100"
                    onClick={onRemove}
                />
            )}
        </li>
    );
};
