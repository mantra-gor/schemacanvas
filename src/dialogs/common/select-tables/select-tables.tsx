import React, { useCallback, useMemo, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { Checkbox } from '@/components/checkbox/checkbox';
import {
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import { Input } from '@/components/input/input';
import { ObjectChip } from '@/components/object-chip/object-chip';
import { Spinner } from '@/components/spinner/spinner';
import type { SelectedTable } from '@/lib/data/import-metadata/filter-metadata';
import type { DatabaseMetadata } from '@/lib/data/import-metadata/metadata-types/database-metadata';
import { schemaNameToDomainSchemaName } from '@/lib/domain/db-schema';
import { cn, waitFor } from '@/lib/utils';
import { largeDialogFooter, largeDialogHeader } from '../large-dialog';
import { MAX_TABLES_IN_DIAGRAM } from './constants';

export interface SelectTablesProps {
    databaseMetadata?: DatabaseMetadata;
    onImport: (options: {
        selectedTables: SelectedTable[];
        databaseMetadata?: DatabaseMetadata;
    }) => Promise<void>;
    onBack: () => void;
}

interface TableInfo extends SelectedTable {
    key: string;
    fullName: string;
}

const ROW_HEIGHT = 40;
/** The rows in view and some around them, so that scrolling and Tab find the next */
const ROWS_BEFORE = 10;
const RENDERED_ROWS = 40;

const collator = new Intl.Collator(undefined, { numeric: true });

const listTables = (metadata?: DatabaseMetadata): TableInfo[] => {
    const toTableInfo = (
        type: TableInfo['type'],
        schemaName: string,
        table: string
    ): TableInfo => {
        const schema = schemaNameToDomainSchemaName(schemaName);
        const fullName = schema ? `${schema}.${table}` : table;
        return { key: `${type}:${fullName}`, schema, table, type, fullName };
    };

    return [
        ...(metadata?.tables ?? []).map(({ schema, table }) =>
            toTableInfo('table', schema, table)
        ),
        ...(metadata?.views ?? []).map(({ schema, view_name }) =>
            toTableInfo('view', schema, view_name)
        ),
    ].sort((a, b) => collator.compare(a.fullName, b.fullName));
};

/** Everything, or only the tables, as long as it is not too much */
const selectByDefault = (allTables: TableInfo[]): Set<string> => {
    const tables = allTables.filter(({ type }) => type === 'table');
    const selected = [allTables, tables].find(
        ({ length }) => length <= MAX_TABLES_IN_DIAGRAM
    );
    return new Set(selected?.map(({ key }) => key));
};

interface TableListProps {
    tables: TableInfo[];
    selectedKeys: Set<string>;
    onToggle: (tables: TableInfo[]) => void;
}

/** Renders only the rows in view, because a database can have thousands of tables */
const TableList: React.FC<TableListProps> = ({
    tables,
    selectedKeys,
    onToggle,
}) => {
    const [scrollTop, setScrollTop] = useState(0);
    const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - ROWS_BEFORE);

    return (
        <div
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2"
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        >
            <div
                className="box-border"
                style={{
                    height: tables.length * ROW_HEIGHT,
                    paddingTop: first * ROW_HEIGHT,
                }}
            >
                {tables.slice(first, first + RENDERED_ROWS).map((table) => {
                    const isSelected = selectedKeys.has(table.key);
                    const isDisabled =
                        !isSelected &&
                        selectedKeys.size >= MAX_TABLES_IN_DIAGRAM;
                    return (
                        <label
                            key={table.key}
                            style={{ height: ROW_HEIGHT }}
                            className={cn(
                                'flex items-center gap-3 rounded-md px-3 text-sm transition-colors hover:bg-accent',
                                isDisabled
                                    ? 'cursor-not-allowed opacity-50'
                                    : 'cursor-pointer'
                            )}
                        >
                            <Checkbox
                                checked={isSelected}
                                disabled={isDisabled}
                                onCheckedChange={() => onToggle([table])}
                            />
                            <ObjectChip kind={table.type} />
                            <span className="truncate" title={table.fullName}>
                                {table.schema ? (
                                    <span className="text-muted-foreground">
                                        {table.schema}.
                                    </span>
                                ) : null}
                                <span className="font-medium">
                                    {table.table}
                                </span>
                            </span>
                        </label>
                    );
                })}
            </div>
        </div>
    );
};

export const SelectTables: React.FC<SelectTablesProps> = ({
    databaseMetadata,
    onImport,
    onBack,
}) => {
    const { t } = useTranslation();
    const allTables = useMemo(
        () => listTables(databaseMetadata),
        [databaseMetadata]
    );
    const [selectedKeys, setSelectedKeys] = useState(() =>
        selectByDefault(allTables)
    );
    const [searchTerm, setSearchTerm] = useState('');
    const [isImporting, setIsImporting] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');

    const foundTables = useMemo(() => {
        const search = searchTerm.trim().toLowerCase();
        return allTables.filter(({ fullName }) =>
            fullName.toLowerCase().includes(search)
        );
    }, [allTables, searchTerm]);

    const groups = useMemo(
        () =>
            (['table', 'view'] as const)
                .map((type) => {
                    const tables = foundTables.filter(
                        (table) => table.type === type
                    );
                    const selected = tables.filter(({ key }) =>
                        selectedKeys.has(key)
                    );
                    return {
                        type,
                        tables,
                        checked:
                            selected.length === tables.length ||
                            (selected.length > 0 && ('indeterminate' as const)),
                    };
                })
                .filter(({ tables }) => tables.length > 0),
        [foundTables, selectedKeys]
    );

    /** Selects what is missing, as far as there is room, or else takes all away */
    const toggle = useCallback((tables: TableInfo[]) => {
        setSelectedKeys((selected) => {
            const missing = tables.filter(({ key }) => !selected.has(key));
            const room = MAX_TABLES_IN_DIAGRAM - selected.size;
            const next = new Set(selected);
            if (missing.length > 0 && room > 0) {
                missing.slice(0, room).forEach(({ key }) => next.add(key));
            } else {
                tables.forEach(({ key }) => next.delete(key));
            }
            return next;
        });
    }, []);

    const handleImport = useCallback(async () => {
        setIsImporting(true);
        setErrorMessage('');
        try {
            // The spinner has to be on the screen before the work starts
            await waitFor(50);
            await onImport({
                selectedTables: allTables.filter(({ key }) =>
                    selectedKeys.has(key)
                ),
                databaseMetadata,
            });
        } catch (error) {
            setErrorMessage(
                error instanceof Error && error.message
                    ? error.message
                    : t('new_diagram_dialog.import_database.import_failed')
            );
        } finally {
            setIsImporting(false);
        }
    }, [allTables, selectedKeys, databaseMetadata, onImport, t]);

    return (
        <>
            <DialogHeader className={largeDialogHeader}>
                <DialogTitle>
                    {t('new_diagram_dialog.select_tables.title')}
                </DialogTitle>
                <DialogDescription>
                    {t(
                        allTables.length > MAX_TABLES_IN_DIAGRAM
                            ? 'new_diagram_dialog.select_tables.limit'
                            : 'new_diagram_dialog.select_tables.description',
                        { max: MAX_TABLES_IN_DIAGRAM }
                    )}
                </DialogDescription>
            </DialogHeader>
            <div className="flex shrink-0 flex-col gap-3 border-b bg-muted/50 px-6 py-4 max-sm:px-5">
                <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        type="search"
                        placeholder={t(
                            'new_diagram_dialog.select_tables.search'
                        )}
                        aria-label={t(
                            'new_diagram_dialog.select_tables.search'
                        )}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-9 max-sm:h-10"
                    />
                </div>
                <div className="flex flex-wrap items-center gap-x-6 text-sm">
                    {groups.map(({ type, tables, checked }) => (
                        <label
                            key={type}
                            className="flex min-h-7 cursor-pointer items-center gap-2.5 tabular-nums max-sm:min-h-10"
                        >
                            <Checkbox
                                checked={checked}
                                onCheckedChange={() => toggle(tables)}
                            />
                            {t(
                                type === 'view'
                                    ? 'new_diagram_dialog.select_tables.all_views'
                                    : 'new_diagram_dialog.select_tables.all_tables',
                                { number: tables.length }
                            )}
                        </label>
                    ))}
                </div>
            </div>
            {foundTables.length > 0 ? (
                <TableList
                    key={searchTerm}
                    tables={foundTables}
                    selectedKeys={selectedKeys}
                    onToggle={toggle}
                />
            ) : (
                <p className="flex min-h-0 flex-1 items-center justify-center p-6 text-center text-sm wrap-break-word text-muted-foreground">
                    {t('new_diagram_dialog.select_tables.no_results', {
                        search: searchTerm.trim(),
                    })}
                </p>
            )}
            {errorMessage ? (
                <p
                    role="alert"
                    className="shrink-0 border-t bg-danger/10 px-6 py-3 text-sm wrap-break-word text-danger max-sm:px-5"
                >
                    {errorMessage}
                </p>
            ) : null}
            <DialogFooter className={largeDialogFooter}>
                <Button
                    type="button"
                    variant="ghost"
                    className="-ml-2.5 px-2.5"
                    onClick={onBack}
                    disabled={isImporting}
                >
                    <ArrowLeft />
                    {t('new_diagram_dialog.back')}
                </Button>
                <span
                    className="ml-auto text-sm text-muted-foreground tabular-nums"
                    role="status"
                >
                    {t('new_diagram_dialog.select_tables.selected', {
                        number: selectedKeys.size,
                    })}
                </span>
                <Button
                    type="button"
                    className="ml-2"
                    onClick={handleImport}
                    disabled={selectedKeys.size === 0 || isImporting}
                >
                    {isImporting ? <Spinner size="small" /> : null}
                    {t('new_diagram_dialog.import')}
                </Button>
            </DialogFooter>
        </>
    );
};
