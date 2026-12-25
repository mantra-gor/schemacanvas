import React, { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Ellipsis, Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DragHandle } from '@/components/drag-handle/drag-handle';
import { ObjectChip } from '@/components/object-chip/object-chip';
import { cn } from '@/lib/utils';
import { LineButton } from './line-button';
import { canBeHidden, type ObjectRow } from './object-tree';
import { RenameField } from './rename-field';
import { RowText } from './row-text';
import type { ObjectActions } from './use-object-actions';

export interface TreeRowProps {
    row: ObjectRow;
    /** Distance from the first row of the group. */
    top: number;
    lineHeight: number;
    level: 2 | 3;
    position: number;
    setSize: number;
    search: string;
    /** Whether Tab leads to this line. */
    isActive: boolean;
    isInspected: boolean;
    isRenaming: boolean;
    isMenuOpen: boolean;
    canMove: boolean;
    /** There is no hover: what it would show is always there. */
    isPhone: boolean;
    actions: ObjectActions;
    onOpenMenu: (row: ObjectRow, anchor: DOMRect) => void;
    onRenamed: (row: ObjectRow, isByKeyboard: boolean) => void;
}

export const TreeRow = React.memo<TreeRowProps>(
    ({
        row,
        top,
        lineHeight,
        level,
        position,
        setSize,
        search,
        isActive,
        isInspected,
        isRenaming,
        isMenuOpen,
        canMove,
        isPhone,
        actions,
        onOpenMenu,
        onRenamed,
    }) => {
        const { t } = useTranslation();
        const [isHovered, setIsHovered] = useState(false);
        const {
            attributes,
            listeners,
            setNodeRef,
            transform,
            transition,
            isDragging,
        } = useSortable({ id: row.key, disabled: !canMove });

        const name =
            row.name ||
            t(
                row.kind === 'note'
                    ? 'side_panel.notes_section.note.empty_note'
                    : 'explorer.unnamed'
            );
        const isHot = isHovered || isActive || isMenuOpen;
        /** What only shows up on hover, or when the line has the focus. */
        const quiet =
            isHovered || isMenuOpen || isPhone
                ? undefined
                : 'hidden group-focus-within:inline-flex';

        return (
            <div
                ref={setNodeRef}
                role="treeitem"
                aria-level={level}
                aria-posinset={position}
                aria-setsize={setSize}
                aria-selected={isInspected}
                aria-label={
                    row.isHidden ? t('explorer.hidden_object', { name }) : name
                }
                tabIndex={isActive ? 0 : -1}
                data-key={row.key}
                title={[name, row.detail].filter(Boolean).join('\n')}
                className={cn(
                    'group absolute inset-x-0 flex items-center gap-2 pr-1 text-[13px] outline-hidden select-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset',
                    level === 3 ? 'pl-9' : 'pl-6',
                    isInspected
                        ? 'bg-selected text-selected-foreground before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-highlight'
                        : 'hover:bg-accent/70',
                    isDragging && 'z-5 bg-card shadow-md shadow-overlay/20'
                )}
                style={{
                    top,
                    height: lineHeight,
                    transform: CSS.Translate.toString(transform),
                    transition,
                }}
                onClick={(event) => {
                    if ((event.target as Element).closest('button, input')) {
                        return;
                    }
                    actions.open(row);
                }}
                onDoubleClick={(event) => {
                    if ((event.target as Element).closest('button, input')) {
                        return;
                    }
                    actions.showOnCanvas(row);
                }}
                onContextMenu={(event) => {
                    event.preventDefault();
                    onOpenMenu(
                        row,
                        new DOMRect(event.clientX, event.clientY, 0, 0)
                    );
                }}
                onPointerEnter={(event) =>
                    setIsHovered(event.pointerType !== 'touch')
                }
                onPointerLeave={() => setIsHovered(false)}
            >
                {canMove && (isHot || isPhone) ? (
                    <DragHandle
                        attributes={attributes}
                        listeners={listeners}
                        className={cn(
                            'absolute inset-y-0 w-5 [&_svg]:size-3.5',
                            level === 3 ? 'left-4' : 'left-1',
                            quiet
                        )}
                    />
                ) : null}
                <ObjectChip
                    kind={row.kind}
                    color={row.color}
                    className={row.isHidden ? 'opacity-45' : undefined}
                />
                {isRenaming ? (
                    <RenameField
                        name={row.constraintName ?? row.name}
                        onRename={(newName) => actions.rename(row, newName)}
                        onClose={(isByKeyboard) => onRenamed(row, isByKeyboard)}
                    />
                ) : (
                    <RowText row={row} name={name} search={search} />
                )}
                <span className="flex shrink-0 items-center">
                    {row.count !== undefined && !isHovered && !isRenaming ? (
                        <span
                            title={t(`explorer.${row.unit}`, {
                                count: row.count,
                            })}
                            className={cn(
                                'px-2 text-xs text-muted-foreground tabular-nums',
                                row.isHidden && 'opacity-70',
                                !isPhone && 'group-focus-within:hidden'
                            )}
                        >
                            {row.count}
                        </span>
                    ) : null}
                    {isHot || isPhone ? (
                        <LineButton
                            icon={Ellipsis}
                            label={t('side_panel.more_actions')}
                            aria-haspopup="menu"
                            aria-expanded={isMenuOpen}
                            className={cn('max-md:order-last', quiet)}
                            onClick={(event) =>
                                onOpenMenu(
                                    row,
                                    event.currentTarget.getBoundingClientRect()
                                )
                            }
                        />
                    ) : null}
                    {/* Last: it must not move when the others appear */}
                    {row.isHidden || (isHot && !isPhone && canBeHidden(row)) ? (
                        <LineButton
                            icon={row.isHidden ? EyeOff : Eye}
                            label={t(
                                row.isHidden
                                    ? 'explorer.show_object'
                                    : 'explorer.hide_object',
                                { name }
                            )}
                            className={row.isHidden ? undefined : quiet}
                            onClick={() =>
                                actions.setTablesVisible(
                                    row.tableIds,
                                    row.isHidden
                                )
                            }
                        />
                    ) : null}
                </span>
            </div>
        );
    }
);
TreeRow.displayName = 'TreeRow';
