import React from 'react';
import {
    ChevronsLeftRight,
    ChevronsRightLeft,
    SlidersHorizontal,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/label/label';
import { ObjectChip } from '@/components/object-chip/object-chip';
import {
    MAX_TABLE_SIZE,
    MID_TABLE_SIZE,
    MIN_TABLE_SIZE,
    type DBTable,
} from '@/lib/domain/db-table';
import { cn } from '@/lib/utils';
import { useCanvasNode } from '../canvas-node-context';
import { headerButton } from '../node-styles';
import { ToolButton } from '../tools/tool-button';

export interface TableNodeHeaderProps {
    table: DBTable;
    color: string;
    /** The name in the new version of the diagram, if that has another one. */
    newName?: string;
    /** Whether to offer the actions. */
    focused: boolean;
}

export const TableNodeHeader: React.FC<TableNodeHeaderProps> = ({
    table,
    color,
    newName,
    focused,
}) => {
    const { t } = useTranslation();
    const { readonly, updateTable, inspectTable } = useCanvasNode();
    const width = table.width ?? MIN_TABLE_SIZE;
    const isWidest = width === MAX_TABLE_SIZE;

    const changeWidth = () => {
        const nextWidth =
            width < MID_TABLE_SIZE ? MID_TABLE_SIZE : MAX_TABLE_SIZE;
        updateTable(table.id, {
            width: isWidest ? MIN_TABLE_SIZE : nextWidth,
        });
    };

    return (
        <div
            className={cn(
                'group/header flex h-11 items-center gap-2 rounded-t-[calc(var(--radius-lg)-1px)] pr-2 pl-2.5',
                table.isView
                    ? 'bg-muted text-foreground'
                    : 'bg-table-header text-table-header-foreground'
            )}
        >
            <ObjectChip kind={table.isView ? 'view' : 'table'} color={color} />
            <Label className="min-w-0 flex-1 truncate leading-normal font-semibold">
                {newName ? (
                    <>
                        <span className="font-normal line-through opacity-70">
                            {table.name}
                        </span>{' '}
                        {newName}
                    </>
                ) : (
                    table.name
                )}
            </Label>
            {focused && !readonly ? (
                <div className="hidden shrink-0 group-hover/header:flex pointer-coarse:flex">
                    <ToolButton
                        label={t('canvas.open_in_side_panel')}
                        className={headerButton}
                        onClick={() => inspectTable(table.id)}
                    >
                        <SlidersHorizontal />
                    </ToolButton>
                    <ToolButton
                        label={
                            isWidest
                                ? t('canvas.narrow_table')
                                : t('canvas.widen_table')
                        }
                        className={headerButton}
                        onClick={changeWidth}
                    >
                        {isWidest ? (
                            <ChevronsRightLeft />
                        ) : (
                            <ChevronsLeftRight />
                        )}
                    </ToolButton>
                </div>
            ) : null}
        </div>
    );
};
