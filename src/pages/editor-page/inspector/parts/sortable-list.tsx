import React from 'react';
import type { DragEndEvent } from '@dnd-kit/core';
import { closestCenter, DndContext } from '@dnd-kit/core';
import {
    SortableContext,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useSortableSensors } from '@/components/drag-handle/use-sortable-sensors';

export interface SortableListProps {
    label: string;
    /** The ids of the rows in their order. */
    ids: string[];
    onMove: (from: number, to: number) => void;
    className?: string;
    children: React.ReactNode;
}

/** A list whose rows can be dragged to another place, also with the keyboard. */
export const SortableList: React.FC<SortableListProps> = ({
    label,
    ids,
    onMove,
    className,
    children,
}) => {
    const sensors = useSortableSensors();

    const finishDrag = ({ active, over }: DragEndEvent) => {
        if (over && active.id !== over.id) {
            onMove(
                ids.indexOf(String(active.id)),
                ids.indexOf(String(over.id))
            );
        }
    };

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={finishDrag}
        >
            <SortableContext items={ids} strategy={verticalListSortingStrategy}>
                <ul aria-label={label} className={className}>
                    {children}
                </ul>
            </SortableContext>
        </DndContext>
    );
};
