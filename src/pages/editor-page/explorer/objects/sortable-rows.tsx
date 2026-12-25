import React from 'react';
import { closestCenter, DndContext, type Modifier } from '@dnd-kit/core';
import {
    SortableContext,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useSortableSensors } from '@/components/drag-handle/use-sortable-sensors';

export interface SortableRowsProps {
    keys: string[];
    onDragChange: (draggedKey: string | undefined) => void;
    /** From one place in the list to another, both counted from 0. */
    onMove: (from: number, to: number) => void;
    children: React.ReactNode;
}

const upAndDownOnly: Modifier[] = [({ transform }) => ({ ...transform, x: 0 })];

/** Rows that can change places with each other. */
export const SortableRows: React.FC<SortableRowsProps> = ({
    keys,
    onDragChange,
    onMove,
    children,
}) => {
    const sensors = useSortableSensors();

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={upAndDownOnly}
            // Its hidden texts do not belong into the list
            accessibility={{ container: document.body }}
            onDragStart={({ active }) => onDragChange(`${active.id}`)}
            onDragCancel={() => onDragChange(undefined)}
            onDragEnd={({ active, over }) => {
                onDragChange(undefined);
                if (over && over.id !== active.id) {
                    onMove(
                        keys.indexOf(`${active.id}`),
                        keys.indexOf(`${over.id}`)
                    );
                }
            }}
        >
            <SortableContext
                items={keys}
                strategy={verticalListSortingStrategy}
            >
                {children}
            </SortableContext>
        </DndContext>
    );
};
