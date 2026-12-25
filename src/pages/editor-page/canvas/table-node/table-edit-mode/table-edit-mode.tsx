import { Input } from '@/components/input/input';
import type { DBTable } from '@/lib/domain';
import { Plus, SlidersHorizontal, X } from 'lucide-react';
import React, {
    useEffect,
    useState,
    useRef,
    useCallback,
    useMemo,
} from 'react';
import { TableEditModeField } from './table-edit-mode-field';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/scroll-area/scroll-area';
import { Button } from '@/components/button/button';
import { ColorPicker } from '@/components/color-picker/color-picker';
import { ObjectChip } from '@/components/object-chip/object-chip';
import { useDiagram } from '@/hooks/use-diagram';
import { useUpdateTable } from '@/hooks/use-update-table';
import { useTranslation } from 'react-i18next';
import { useLayout } from '@/hooks/use-layout';
import { SelectBox } from '@/components/select-box/select-box';
import type { SelectBoxOption } from '@/components/select-box/select-box';
import {
    databasesWithSchemas,
    schemaNameToSchemaId,
} from '@/lib/domain/db-schema';
import type { DBSchema } from '@/lib/domain/db-schema';
import { defaultSchemas } from '@/lib/data/default-schemas';
import { useZoom } from '../../hooks/use-zoom';
import { headerButton } from '../../node-styles';
import { ToolButton } from '../../tools/tool-button';

// The header is dark, its inputs are not.
const headerInput = 'h-7 rounded-sm bg-background text-[13px] text-foreground';

export interface TableEditModeProps {
    table: DBTable;
    color: string;
    focusFieldId?: string;
    onClose: () => void;
}

export const TableEditMode: React.FC<TableEditModeProps> = React.memo(
    ({ table, color, focusFieldId: focusFieldIdProp, onClose }) => {
        const scrollAreaRef = useRef<HTMLDivElement>(null);
        const fieldRefs = useRef<Map<string, HTMLDivElement>>(new Map());
        const { createField, updateTable, schemas, databaseType } =
            useDiagram();
        const { t } = useTranslation();
        const { inspect } = useLayout();
        const enlargement = Math.max(1, 1 / useZoom());
        const { tableName, handleTableNameChange } = useUpdateTable(table);
        const [focusFieldId, setFocusFieldId] = useState<string | undefined>(
            focusFieldIdProp
        );
        const inputRef = useRef<HTMLInputElement>(null);

        // Schema-related state
        const [isCreatingNewSchema, setIsCreatingNewSchema] = useState(false);
        const [newSchemaName, setNewSchemaName] = useState('');
        const [selectedSchemaId, setSelectedSchemaId] = useState<string>(() =>
            table.schema ? schemaNameToSchemaId(table.schema) : ''
        );

        // Sync selectedSchemaId when table.schema changes
        useEffect(() => {
            setSelectedSchemaId(
                table.schema ? schemaNameToSchemaId(table.schema) : ''
            );
        }, [table.schema]);

        const supportsSchemas = useMemo(
            () => databasesWithSchemas.includes(databaseType),
            [databaseType]
        );

        const defaultSchemaName = useMemo(
            () => defaultSchemas?.[databaseType],
            [databaseType]
        );

        const schemaOptions: SelectBoxOption[] = useMemo(
            () =>
                schemas.map((schema) => ({
                    value: schema.id,
                    label: schema.name,
                })),
            [schemas]
        );

        useEffect(() => {
            setFocusFieldId(focusFieldIdProp);
            if (!focusFieldIdProp) {
                inputRef.current?.select();
            }
        }, [focusFieldIdProp]);

        // Callback to store field refs
        const setFieldRef = useCallback((fieldId: string) => {
            return (element: HTMLDivElement | null) => {
                if (element) {
                    fieldRefs.current.set(fieldId, element);
                } else {
                    fieldRefs.current.delete(fieldId);
                }
            };
        }, []);

        const scrollToFieldId = useCallback((fieldId: string) => {
            const fieldElement = fieldRefs.current.get(fieldId);
            if (fieldElement) {
                fieldElement.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center',
                });
            }
        }, []);

        // Scroll to focused field when component mounts
        useEffect(() => {
            if (focusFieldId) {
                scrollToFieldId(focusFieldId);
            }
        }, [focusFieldId, scrollToFieldId]);

        // Handle wheel events: allow zoom to pass through, but handle scroll locally
        useEffect(() => {
            const handleWheel = (e: WheelEvent) => {
                // If Ctrl or Cmd is pressed, it's a zoom gesture - let it pass through to canvas
                if (e.ctrlKey || e.metaKey) {
                    return;
                }

                // Otherwise, it's a scroll - stop propagation to prevent canvas panning
                e.stopPropagation();
            };

            const scrollArea = scrollAreaRef.current;
            if (scrollArea) {
                // Use passive: false to allow preventDefault if needed
                scrollArea.addEventListener('wheel', handleWheel, {
                    passive: false,
                });

                return () => {
                    scrollArea.removeEventListener('wheel', handleWheel);
                };
            }
        }, []);

        const handleAddField = useCallback(async () => {
            const field = await createField(table.id);

            if (field.id) {
                setFocusFieldId(field.id);
            }
        }, [createField, table.id]);

        const handleColorChange = useCallback(
            (newColor: string) => {
                updateTable(table.id, { color: newColor });
            },
            [updateTable, table.id]
        );

        const handleSchemaChange = useCallback(
            (schemaId: string) => {
                const schema = schemas.find((s) => s.id === schemaId);
                if (schema) {
                    updateTable(table.id, { schema: schema.name });
                    setSelectedSchemaId(schemaId);
                }
            },
            [schemas, updateTable, table.id]
        );

        const handleCreateNewSchema = useCallback(() => {
            if (newSchemaName.trim()) {
                const trimmedName = newSchemaName.trim();
                const newSchema: DBSchema = {
                    id: schemaNameToSchemaId(trimmedName),
                    name: trimmedName,
                    tableCount: 0,
                };
                updateTable(table.id, { schema: newSchema.name });
                setSelectedSchemaId(newSchema.id);
                setIsCreatingNewSchema(false);
                setNewSchemaName('');
            }
        }, [newSchemaName, updateTable, table.id]);

        const handleToggleSchemaMode = useCallback(() => {
            if (isCreatingNewSchema && newSchemaName.trim()) {
                // If we're leaving create mode with a value, create the schema
                handleCreateNewSchema();
            } else {
                // Otherwise just toggle modes
                setIsCreatingNewSchema(!isCreatingNewSchema);
                setNewSchemaName('');
            }
        }, [isCreatingNewSchema, newSchemaName, handleCreateNewSchema]);

        const openTableInEditor = useCallback(() => {
            inspect({ kind: 'table', id: table.id });
        }, [inspect, table.id]);

        return (
            <div
                className="absolute -top-6 left-1/2 z-50 flex origin-top -translate-x-1/2 animate-in cursor-auto flex-col rounded-lg border border-table-border bg-card text-[13px] text-foreground shadow-xl ring-4 shadow-overlay/15 ring-highlight/60 fade-in-0 dark:shadow-overlay/60"
                style={{
                    // Covers the table, but stays readable in a small diagram
                    scale: `${enlargement}`,
                    height: `max(300px, (100% + 48px) / ${enlargement})`,
                    width: `max(400px, (100% + 48px) / ${enlargement})`,
                }}
                onClick={(e) => e.stopPropagation()}
            >
                <div
                    className={cn(
                        'flex h-11 shrink-0 cursor-move items-center gap-2 rounded-t-[calc(var(--radius-lg)-1px)] pr-2 pl-2.5',
                        table.isView
                            ? 'bg-muted'
                            : 'bg-table-header text-table-header-foreground'
                    )}
                >
                    <ObjectChip
                        kind={table.isView ? 'view' : 'table'}
                        color={color}
                    />
                    {supportsSchemas && !isCreatingNewSchema ? (
                        <SelectBox
                            options={schemaOptions}
                            value={selectedSchemaId}
                            onChange={(value) =>
                                handleSchemaChange(value as string)
                            }
                            placeholder={
                                defaultSchemaName || t('canvas.select_schema')
                            }
                            aria-label={t('canvas.select_schema')}
                            className={cn(
                                headerInput,
                                'min-h-7 w-24 shrink-0 py-0 pr-0.5 pl-2'
                            )}
                            popoverClassName="w-[200px]"
                            commandOnMouseDown={(e) => e.stopPropagation()}
                            commandOnClick={(e) => e.stopPropagation()}
                            footerButtons={
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="w-full rounded-none text-xs"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleToggleSchemaMode();
                                    }}
                                >
                                    <Plus />
                                    {t('canvas.create_schema')}
                                </Button>
                            }
                        />
                    ) : null}
                    {supportsSchemas && isCreatingNewSchema ? (
                        <Input
                            value={newSchemaName}
                            onChange={(e) => setNewSchemaName(e.target.value)}
                            placeholder={defaultSchemaName}
                            aria-label={t('canvas.new_schema_name')}
                            className={cn(headerInput, 'w-28 shrink-0 px-2')}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    handleCreateNewSchema();
                                } else if (e.key === 'Escape') {
                                    handleToggleSchemaMode();
                                }
                            }}
                            onBlur={handleToggleSchemaMode}
                            autoFocus
                        />
                    ) : null}
                    <Input
                        ref={inputRef}
                        className={cn(headerInput, 'min-w-0 flex-1 px-2')}
                        placeholder={t('canvas.table_name')}
                        aria-label={t('canvas.table_name')}
                        value={tableName}
                        onChange={(e) => handleTableNameChange(e.target.value)}
                    />
                    <div className="flex shrink-0">
                        <ToolButton
                            label={t('canvas.open_in_side_panel')}
                            className={headerButton}
                            onClick={openTableInEditor}
                        >
                            <SlidersHorizontal />
                        </ToolButton>
                        <ToolButton
                            label={t('canvas.close')}
                            className={headerButton}
                            onClick={onClose}
                        >
                            <X />
                        </ToolButton>
                    </div>
                </div>

                <ScrollArea ref={scrollAreaRef} className="nodrag flex-1 p-2">
                    {table.fields.map((field) => (
                        <div key={field.id} ref={setFieldRef(field.id)}>
                            <TableEditModeField
                                table={table}
                                field={field}
                                focused={focusFieldId === field.id}
                            />
                        </div>
                    ))}
                </ScrollArea>

                <div className="flex shrink-0 cursor-move items-center gap-2 border-t p-2">
                    <Button
                        variant="outline"
                        size="sm"
                        className="text-[13px]"
                        onClick={handleAddField}
                    >
                        <Plus />
                        {t('side_panel.tables_section.table.add_field')}
                    </Button>
                    {table.isView ? null : (
                        <ColorPicker
                            color={color}
                            onChange={handleColorChange}
                            popoverOnMouseDown={(e) => e.stopPropagation()}
                            popoverOnClick={(e) => e.stopPropagation()}
                        />
                    )}
                    <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                        {table.fields.length}{' '}
                        {t('side_panel.tables_section.table.fields')}
                    </span>
                </div>
            </div>
        );
    }
);

TableEditMode.displayName = 'TableEditMode';
