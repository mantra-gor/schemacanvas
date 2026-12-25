import React from 'react';
import { LayoutGrid, Magnet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ObjectKind } from '@/components/object-chip/object-icons';
import { objectIcons } from '@/components/object-chip/object-icons';
import { Separator } from '@/components/separator/separator';
import { useAddObjects } from '@/hooks/use-add-objects';
import { getOperatingSystem } from '@/lib/utils';
import { useAutoArrange } from '../hooks/use-auto-arrange';
import { ToolButton } from './tool-button';

const shiftKey = getOperatingSystem() === 'mac' ? '⇧' : 'Shift';
const dockButton = 'size-9 [&_svg]:size-4.5';

export interface DockProps {
    isSnapping: boolean;
    onToggleSnapping: () => void;
}

/** Tools at the left edge of the canvas: add something, then arrange it. */
export const Dock: React.FC<DockProps> = React.memo(
    ({ isSnapping, onToggleSnapping }) => {
        const { t } = useTranslation();
        const { addTable, addView, addRelationship, addArea, addNote } =
            useAddObjects();
        const autoArrange = useAutoArrange();

        const adders: { kind: ObjectKind; label: string; add: () => void }[] = [
            {
                kind: 'table',
                label: t('canvas_context_menu.new_table'),
                add: addTable,
            },
            {
                kind: 'view',
                label: t('canvas_context_menu.new_view'),
                add: addView,
            },
            {
                kind: 'relationship',
                label: t('canvas_context_menu.new_relationship'),
                add: addRelationship,
            },
            {
                kind: 'area',
                label: t('canvas_context_menu.new_area'),
                add: addArea,
            },
            {
                kind: 'note',
                label: t('canvas_context_menu.new_note'),
                add: addNote,
            },
        ];

        return (
            <div
                role="toolbar"
                aria-label={t('toolbar.label')}
                aria-orientation="vertical"
                className="absolute top-1/2 left-3 z-10 flex -translate-y-1/2 flex-col gap-0.5 rounded-xl border bg-card p-1 shadow-lg shadow-overlay/10 dark:shadow-overlay/50"
            >
                {adders.map(({ kind, label, add }) => {
                    const Icon = objectIcons[kind];
                    return (
                        <ToolButton
                            key={kind}
                            label={label}
                            tooltipSide="right"
                            className={dockButton}
                            onClick={add}
                        >
                            <Icon />
                        </ToolButton>
                    );
                })}
                <Separator className="mx-auto my-1 w-6" />
                <ToolButton
                    label={t('toolbar.reorder_diagram')}
                    tooltipSide="right"
                    className={dockButton}
                    onClick={autoArrange}
                >
                    <LayoutGrid />
                </ToolButton>
                <ToolButton
                    label={t('snap_to_grid_tooltip', { key: shiftKey })}
                    tooltipSide="right"
                    aria-pressed={isSnapping}
                    className={dockButton}
                    onClick={onToggleSnapping}
                >
                    <Magnet />
                </ToolButton>
            </div>
        );
    }
);

Dock.displayName = 'Dock';
