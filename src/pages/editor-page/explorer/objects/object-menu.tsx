import React, { useRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
    Check,
    Copy,
    Eye,
    EyeOff,
    FileKey2,
    FolderInput,
    Highlighter,
    LocateFixed,
    Palette,
    Pencil,
    Rows3,
    Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuPortal,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import { useDiagram } from '@/hooks/use-diagram';
import { colorOptions } from '@/lib/colors';
import { supportsIndexes } from '@/lib/domain/database-capabilities';
import { canBeHidden, type ObjectRow } from './object-tree';
import type { ObjectActions } from './use-object-actions';

export interface ObjectMenuProps {
    row: ObjectRow;
    /** The button or the point of the screen that the menu belongs to. */
    anchor: DOMRect;
    isOpen: boolean;
    actions: ObjectActions;
    onClose: () => void;
    onEdit: () => void;
    onRemove: () => void;
    /** The menu is gone, and nothing has the focus. */
    onFocusReleased: () => void;
}

interface EntryProps {
    icon: LucideIcon;
    label: string;
    onSelect: () => void;
    shortcut?: string;
    disabled?: boolean;
    destructive?: boolean;
}

const Entry: React.FC<EntryProps> = ({
    icon: Icon,
    label,
    onSelect,
    shortcut,
    disabled,
    destructive,
}) => (
    <DropdownMenuItem
        disabled={disabled}
        onSelect={onSelect}
        className={destructive ? 'text-danger focus:text-danger' : undefined}
    >
        <Icon className="size-4 opacity-70" />
        {label}
        {shortcut ? (
            <DropdownMenuShortcut>{shortcut}</DropdownMenuShortcut>
        ) : null}
    </DropdownMenuItem>
);

const ColorEntry: React.FC<{
    color: string;
    onSelect: (color: string) => void;
}> = ({ color, onSelect }) => {
    const { t } = useTranslation();

    return (
        <DropdownMenuSub>
            <DropdownMenuSubTrigger>
                <Palette className="size-4 opacity-70" />
                <span className="flex-1">{t('side_panel.change_color')}</span>
                <span
                    className="ml-4 size-3.5 rounded-xs"
                    style={{ backgroundColor: color }}
                />
            </DropdownMenuSubTrigger>
            <DropdownMenuPortal>
                <DropdownMenuSubContent
                    collisionPadding={8}
                    className="grid min-w-0 grid-cols-6 gap-1.5 p-2"
                >
                    {colorOptions.map((option, index) => (
                        <DropdownMenuItem
                            key={option}
                            aria-label={t('explorer.color', {
                                number: index + 1,
                            })}
                            onSelect={() => onSelect(option)}
                            className="size-6 justify-center p-0 text-tag-foreground ring-offset-popover focus:text-tag-foreground focus:ring-2 focus:ring-ring focus:ring-offset-2 max-md:size-9"
                            style={{ backgroundColor: option }}
                        >
                            {option === color ? (
                                <Check className="size-3.5" />
                            ) : null}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuSubContent>
            </DropdownMenuPortal>
        </DropdownMenuSub>
    );
};

const deleteLabels = {
    table: 'side_panel.tables_section.table.table_actions.delete_table',
    view: 'side_panel.tables_section.table.table_actions.delete_view',
    relationship: 'side_panel.refs_section.relationship.delete_relationship',
    dependency: 'side_panel.refs_section.dependency.delete_dependency',
    area: 'side_panel.areas_section.area.area_actions.delete_area',
    note: 'side_panel.notes_section.note.note_actions.delete_note',
    customType:
        'side_panel.custom_types_section.custom_type.delete_custom_type',
} as const;

const TableEntries: React.FC<Pick<ObjectMenuProps, 'row' | 'actions'>> = ({
    row: { id, kind },
    actions,
}) => {
    const { t } = useTranslation();
    const { databaseType } = useDiagram();
    const isView = kind === 'view';

    return (
        <>
            {actions.hasSchemas ? (
                <Entry
                    icon={FolderInput}
                    label={t(
                        'side_panel.tables_section.table.table_actions.change_schema'
                    )}
                    onSelect={() => actions.changeSchema(id)}
                />
            ) : null}
            <DropdownMenuSeparator />
            <Entry
                icon={Rows3}
                label={t(
                    'side_panel.tables_section.table.table_actions.add_field'
                )}
                onSelect={() => actions.addField(id)}
            />
            {!isView && supportsIndexes(databaseType) ? (
                <Entry
                    icon={FileKey2}
                    label={t(
                        'side_panel.tables_section.table.table_actions.add_index'
                    )}
                    onSelect={() => actions.addIndex(id)}
                />
            ) : null}
            <Entry
                icon={Copy}
                label={t(
                    isView
                        ? 'side_panel.tables_section.table.table_actions.duplicate_view'
                        : 'side_panel.tables_section.table.table_actions.duplicate_table'
                )}
                onSelect={() => actions.duplicateTable(id)}
            />
        </>
    );
};

const CustomTypeEntries: React.FC<Pick<ObjectMenuProps, 'row' | 'actions'>> = ({
    row: { id, name },
    actions,
}) => {
    const { t } = useTranslation();
    const { tables, highlightedCustomType } = useDiagram();
    const isHighlighted = highlightedCustomType?.id === id;
    const isUsed = tables.some(({ fields }) =>
        fields.some((field) => field.type.name === name)
    );

    return (
        <Entry
            icon={Highlighter}
            label={t(
                isHighlighted
                    ? 'side_panel.custom_types_section.custom_type.custom_type_actions.clear_field_highlight'
                    : 'side_panel.custom_types_section.custom_type.custom_type_actions.highlight_fields'
            )}
            disabled={!isUsed}
            onSelect={() =>
                actions.highlightCustomType(isHighlighted ? undefined : id)
            }
        />
    );
};

/** What can be done with an object: opened by its button or a right click. */
export const ObjectMenu: React.FC<ObjectMenuProps> = ({
    row,
    anchor,
    isOpen,
    actions,
    onClose,
    onEdit,
    onRemove,
    onFocusReleased,
}) => {
    const { t } = useTranslation();
    const { kind, isHidden, color } = row;
    // The field for the new name can only take the focus when the menu,
    // which keeps it to itself, is gone
    const startsEditingRef = useRef(false);

    return (
        <DropdownMenu
            open={isOpen}
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DropdownMenuTrigger asChild>
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute"
                    style={{
                        left: anchor.x,
                        top: anchor.y,
                        width: anchor.width,
                        height: anchor.height,
                    }}
                />
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="start"
                collisionPadding={8}
                aria-labelledby={undefined}
                aria-label={row.name}
                className="min-w-52"
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    if (startsEditingRef.current) {
                        startsEditingRef.current = false;
                        onEdit();
                    } else {
                        onFocusReleased();
                    }
                }}
            >
                {kind !== 'customType' ? (
                    <Entry
                        icon={LocateFixed}
                        label={t('side_panel.focus_on_canvas')}
                        onSelect={() => actions.showOnCanvas(row)}
                    />
                ) : (
                    <CustomTypeEntries row={row} actions={actions} />
                )}
                {isHidden || canBeHidden(row) ? (
                    <Entry
                        icon={isHidden ? Eye : EyeOff}
                        label={t(isHidden ? 'explorer.show' : 'explorer.hide')}
                        onSelect={() =>
                            actions.setTablesVisible(row.tableIds, isHidden)
                        }
                    />
                ) : null}
                {!actions.isReadonly ? (
                    <>
                        <DropdownMenuSeparator />
                        {kind !== 'dependency' ? (
                            <Entry
                                icon={Pencil}
                                label={t(
                                    kind === 'note'
                                        ? 'side_panel.notes_section.note.note_actions.edit_content'
                                        : 'side_panel.rename'
                                )}
                                shortcut="F2"
                                onSelect={() => {
                                    startsEditingRef.current = true;
                                }}
                            />
                        ) : null}
                        {color ? (
                            <ColorEntry
                                color={color}
                                onSelect={(newColor) =>
                                    actions.setColor(row, newColor)
                                }
                            />
                        ) : null}
                        {kind === 'table' || kind === 'view' ? (
                            <TableEntries row={row} actions={actions} />
                        ) : null}
                        {kind !== 'dependency' ? (
                            <DropdownMenuSeparator />
                        ) : null}
                        <Entry
                            icon={Trash2}
                            label={t(deleteLabels[kind])}
                            shortcut="⌫"
                            destructive
                            onSelect={onRemove}
                        />
                    </>
                ) : null}
            </DropdownMenuContent>
        </DropdownMenu>
    );
};
