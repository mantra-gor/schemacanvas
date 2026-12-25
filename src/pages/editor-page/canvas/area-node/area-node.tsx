import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { NodeProps, Node } from '@xyflow/react';
import { NodeResizer } from '@xyflow/react';
import type { Area } from '@/lib/domain/area';
import { useDiagram } from '@/hooks/use-diagram';
import { Input } from '@/components/input/input';
import { useClickAway, useKeyPressEvent } from 'react-use';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { useTranslation } from 'react-i18next';
import { transparentColor } from '@/lib/colors';
import { cn } from '@/lib/utils';
import { Check, Pencil } from 'lucide-react';
import { useLayout } from '@/hooks/use-layout';
import { useCanvas } from '@/hooks/use-canvas';
import type { CanvasEvent } from '@/context/canvas-context/canvas-context';
import { useDiff } from '@/context/diff-context/use-diff';
import type { DiffStatus } from '../diff-status';
import { diffFrames } from '../diff-status';
import { DiffStatusBadge } from '../diff-status-badge';
import { resizeHandle, selectedFrame } from '../node-styles';
import { ToolButton } from '../tools/tool-button';

export type AreaNodeType = Node<
    {
        area: Area;
    },
    'area'
>;

// The label has the colour of the area, so the buttons in it take its text's.
const labelButton =
    'size-6 rounded-sm text-current hover:bg-current/15 hover:text-current [&_svg]:size-3.5';

export const AreaNode: React.FC<NodeProps<AreaNodeType>> = React.memo(
    ({ selected, dragging, data: { area } }) => {
        const { updateArea, readonly } = useDiagram();
        const { t } = useTranslation();
        const [editMode, setEditMode] = useState(false);
        const [areaName, setAreaName] = useState(area.name);
        const inputRef = React.useRef<HTMLInputElement>(null);
        const { inspect } = useLayout();

        const { checkIfNewArea, checkIfAreaRemoved } = useDiff();
        const diffStatus: DiffStatus | undefined = checkIfNewArea({
            areaId: area.id,
        })
            ? 'added'
            : checkIfAreaRemoved({ areaId: area.id })
              ? 'removed'
              : undefined;
        const canRename = !readonly && !diffStatus;

        const editAreaName = useCallback(() => {
            if (!editMode) return;
            if (areaName.trim()) {
                updateArea(area.id, { name: areaName.trim() });
            }
            setEditMode(false);
        }, [areaName, area.id, updateArea, editMode]);

        const abortEdit = useCallback(() => {
            setEditMode(false);
            setAreaName(area.name);
        }, [area.name]);

        // An area that is scrolled out of view is not rendered any more.
        const editAreaNameRef = useRef(editAreaName);
        editAreaNameRef.current = editAreaName;
        useEffect(() => () => editAreaNameRef.current(), []);

        useClickAway(inputRef, editAreaName);
        useKeyPressEvent('Enter', editAreaName);
        useKeyPressEvent('Escape', abortEdit);

        const { setEditTableModeTable, events } = useCanvas();

        const startEdit = useCallback(() => {
            setAreaName(area.name);
            setEditMode(true);
        }, [area.name]);

        const onCanvasEvent = useCallback(
            (event: CanvasEvent) => {
                if (
                    event.action === 'edit_area_name' &&
                    event.data.areaId === area.id &&
                    !readonly
                ) {
                    startEdit();
                }
            },
            [area.id, readonly, startEdit]
        );
        events.useSubscription(onCanvasEvent);

        const enterEditMode = (e: React.MouseEvent) => {
            e.stopPropagation();
            startEdit();
        };

        const name = (
            <span
                className="truncate"
                onDoubleClick={canRename ? enterEditMode : undefined}
            >
                {area.name}
            </span>
        );

        return (
            <div
                className={cn(
                    'relative h-full rounded-lg border-2',
                    selected && selectedFrame,
                    diffStatus && diffFrames[diffStatus]
                )}
                style={{
                    backgroundColor: transparentColor(area.color, 9),
                    borderColor: selected
                        ? undefined
                        : transparentColor(area.color, 60),
                }}
                onClick={(e) => {
                    setEditTableModeTable(null);
                    if (e.detail === 2) {
                        inspect({ kind: 'area', id: area.id });
                    }
                }}
            >
                {diffStatus ? <DiffStatusBadge status={diffStatus} /> : null}
                {!readonly ? (
                    <NodeResizer
                        isVisible={!!selected && !dragging}
                        lineClassName="border-4 border-transparent"
                        handleClassName={resizeHandle}
                        minHeight={100}
                        minWidth={100}
                    />
                ) : null}
                <div
                    className="group/label flex h-8 w-fit max-w-full items-center gap-1 rounded-tl-[calc(var(--radius-lg)-2px)] rounded-br-lg px-3 text-sm font-semibold text-tag-foreground"
                    style={{ backgroundColor: area.color }}
                >
                    {editMode && !readonly ? (
                        <>
                            <Input
                                ref={inputRef}
                                autoFocus
                                type="text"
                                placeholder={area.name}
                                value={areaName}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => setAreaName(e.target.value)}
                                className="nodrag -ml-2 h-6 w-48 rounded-sm px-2 text-sm text-foreground"
                            />
                            <ToolButton
                                label={t('canvas.save_area_name')}
                                className={cn(labelButton, '-mr-2')}
                                onClick={editAreaName}
                            >
                                <Check />
                            </ToolButton>
                        </>
                    ) : canRename ? (
                        <>
                            <Tooltip>
                                <TooltipTrigger asChild>{name}</TooltipTrigger>
                                <TooltipContent>
                                    {t('tool_tips.double_click_to_edit')}
                                </TooltipContent>
                            </Tooltip>
                            <div className="-mr-2 hidden group-hover/label:block">
                                <ToolButton
                                    label={t('canvas.rename_area')}
                                    className={labelButton}
                                    onClick={enterEditMode}
                                >
                                    <Pencil />
                                </ToolButton>
                            </div>
                        </>
                    ) : (
                        name
                    )}
                </div>
            </div>
        );
    }
);

AreaNode.displayName = 'AreaNode';
