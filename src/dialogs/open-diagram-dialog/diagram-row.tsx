import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DatabaseIcon } from '@/components/database-icon/database-icon';
import { Input } from '@/components/input/input';
import { TableCell, TableRow } from '@/components/table/table';
import type { DiagramSummary } from '@/context/storage-context/storage-context';
import { databaseTypeToLabelMap } from '@/lib/databases';
import { databaseEditionToLabelMap } from '@/lib/domain/database-edition';
import { DiagramRowActionsMenu } from './diagram-row-actions-menu/diagram-row-actions-menu';
import { timeAgo } from './time-ago';

const focusSibling = (row: HTMLElement, key: string) => {
    const rows = [
        ...(row.parentElement?.querySelectorAll<HTMLElement>(
            '[data-diagram-id]'
        ) ?? []),
    ];
    const index = rows.indexOf(row);
    const target = {
        ArrowDown: rows[index + 1],
        ArrowUp: rows[index - 1],
        Home: rows[0],
        End: rows.at(-1),
    }[key];
    target?.focus();
};

interface NameInputProps {
    name: string;
    /** Without a name when nothing changes. */
    onDone: (name?: string) => void;
}

const NameInput: React.FC<NameInputProps> = ({ name, onDone }) => {
    const { t } = useTranslation();
    const [value, setValue] = useState(name);
    // The input also loses the focus when it goes away
    const isDoneRef = useRef(false);

    const finish = (newName?: string) => {
        if (isDoneRef.current) return;
        isDoneRef.current = true;
        onDone(newName && newName !== name ? newName : undefined);
    };

    return (
        <Input
            autoFocus
            className="h-8"
            aria-label={t('open_diagram_dialog.name_label')}
            value={value}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setValue(e.target.value)}
            onBlur={() => finish(value.trim())}
            onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== 'Escape') return;
                // Escape must not close the dialog
                e.preventDefault();
                e.stopPropagation();
                finish(e.key === 'Enter' ? value.trim() : undefined);
                e.currentTarget.closest('tr')?.focus();
            }}
        />
    );
};

export interface DiagramRowProps {
    diagram: DiagramSummary;
    isCurrent: boolean;
    isSelected: boolean;
    onSelect: () => void;
    onOpen: () => void;
    onRename: (name: string) => void;
    onDuplicate: () => void;
    onDelete: () => void;
}

export const DiagramRow: React.FC<DiagramRowProps> = ({
    diagram,
    isCurrent,
    isSelected,
    onSelect,
    onOpen,
    onRename,
    onDuplicate,
    onDelete,
}) => {
    const { t, i18n } = useTranslation();
    const [isRenaming, setIsRenaming] = useState(false);
    const { databaseType, databaseEdition, updatedAt } = diagram;
    const database = databaseTypeToLabelMap[databaseType];
    const lastChange = timeAgo(updatedAt, i18n.language);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTableRowElement>) => {
        // Keys pressed in the name input or on the menu button are not ours
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen();
        } else if (e.key === 'F2') {
            e.preventDefault();
            setIsRenaming(true);
        } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
            e.preventDefault();
            focusSibling(e.currentTarget, e.key);
        }
    };

    return (
        <TableRow
            data-diagram-id={diagram.id}
            data-state={isSelected ? 'selected' : undefined}
            aria-current={isCurrent || undefined}
            tabIndex={0}
            className="h-14 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            onFocus={onSelect}
            onClick={onSelect}
            onDoubleClick={(e) => {
                if (!(e.target as HTMLElement).closest('input, button')) {
                    onOpen();
                }
            }}
            onKeyDown={handleKeyDown}
        >
            <TableCell className="pl-6 max-sm:pl-5">
                <div className="flex items-center gap-3">
                    {/* The name of the database is in the row as text */}
                    <span aria-hidden="true" className="contents">
                        <DatabaseIcon databaseType={databaseType} size="md" />
                    </span>
                    {isRenaming ? (
                        <NameInput
                            name={diagram.name}
                            onDone={(name) => {
                                setIsRenaming(false);
                                if (name) onRename(name);
                            }}
                        />
                    ) : (
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2.5">
                                <span className="min-w-0 font-medium wrap-break-word">
                                    {diagram.name}
                                </span>
                                {isCurrent ? (
                                    <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground">
                                        <span className="size-1.5 rounded-full bg-highlight" />
                                        {t('open_diagram_dialog.current')}
                                    </span>
                                ) : null}
                            </div>
                            <div className="text-xs text-muted-foreground sm:hidden">
                                {database} · {lastChange}
                            </div>
                        </div>
                    )}
                </div>
            </TableCell>
            <TableCell className="hidden sm:table-cell">
                {database}
                {databaseEdition ? (
                    <span className="block text-xs text-muted-foreground">
                        {databaseEditionToLabelMap[databaseEdition]}
                    </span>
                ) : null}
            </TableCell>
            <TableCell className="text-right tabular-nums">
                {diagram.tableCount}
            </TableCell>
            <TableCell
                className="hidden text-muted-foreground sm:table-cell"
                title={updatedAt.toLocaleString()}
            >
                {lastChange}
            </TableCell>
            <TableCell className="pr-4 text-right max-sm:pr-2">
                <DiagramRowActionsMenu
                    diagramName={diagram.name}
                    onOpen={onOpen}
                    onRename={() => setIsRenaming(true)}
                    onDuplicate={onDuplicate}
                    onDelete={onDelete}
                />
            </TableCell>
        </TableRow>
    );
};
