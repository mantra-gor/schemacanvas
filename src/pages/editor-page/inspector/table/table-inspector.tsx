import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ObjectChip } from '@/components/object-chip/object-chip';
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from '@/components/tabs/tabs';
import { useDiagram } from '@/hooks/use-diagram';
import { useFocusOn } from '@/hooks/use-focus-on';
import { defaultSchemas } from '@/lib/data/default-schemas';
import { supportsCheckConstraints } from '@/lib/domain/database-capabilities';
import type { DBTable } from '@/lib/domain/db-table';
import { generateId } from '@/lib/utils';
import { InspectorHeader } from '../parts/inspector-header';
import { ChecksTab } from './checks/checks-tab';
import { ColumnsTab } from './columns/columns-tab';
import { IndexesTab } from './indexes/indexes-tab';
import { InfoTab } from './info-tab';
import { useTableMenu } from './use-table-menu';
import { headerChip } from '../parts/styles';

export type TableTab = 'columns' | 'indexes' | 'checks' | 'info';

export interface TableInspectorProps {
    table: DBTable;
    /** The tab that was open last, maybe for another table. */
    lastTab: TableTab;
    onTabChange: (tab: TableTab) => void;
}

/** The properties of a table or a view. */
export const TableInspector: React.FC<TableInspectorProps> = ({
    table,
    lastTab,
    onTabChange,
}) => {
    const { t } = useTranslation();
    const {
        databaseType,
        updateTable,
        createField,
        createIndex,
        addIndex,
        createCheckConstraint,
    } = useDiagram();
    const { focusOnTable } = useFocusOn();
    const [openId, setOpenId] = useState<string>();
    const [newId, setNewId] = useState<string>();

    const showTab = useCallback(
        (tab: TableTab) => {
            setNewId(undefined);
            onTabChange(tab);
        },
        [onTabChange]
    );
    const openNewItem = (id: string) => {
        setOpenId(id);
        setNewId(id);
    };

    const addColumn = useCallback(async () => {
        showTab('columns');
        setNewId((await createField(table.id)).id);
    }, [showTab, createField, table.id]);
    const addNewIndex = async () => {
        showTab('indexes');
        openNewItem((await createIndex(table.id)).id);
    };
    const addUniqueConstraint = async () => {
        const names = new Set(table.indexes.map(({ name }) => name));
        let number = 1;
        while (names.has(`${table.name}_unique_${number}`)) {
            number++;
        }
        const id = generateId();
        await addIndex(table.id, {
            id,
            name: `${table.name}_unique_${number}`,
            fieldIds: [],
            unique: true,
            createdAt: Date.now(),
        });
        openNewItem(id);
    };
    const addCheck = async () => {
        openNewItem((await createCheckConstraint(table.id)).id);
    };

    const menu = useTableMenu(table, { addColumn, addIndex: addNewIndex });
    const checkCount = table.checkConstraints?.length ?? 0;
    const tabs: { value: TableTab; label: string; count?: number }[] = [
        {
            value: 'columns',
            label: t('side_panel.tables_section.table.fields'),
            count: table.fields.length,
        },
        ...(table.isView
            ? []
            : [
                  {
                      value: 'indexes' as const,
                      label: t('side_panel.tables_section.table.indexes'),
                      count: table.indexes.length,
                  },
              ]),
        ...(checkCount > 0 ||
        (!table.isView && supportsCheckConstraints(databaseType))
            ? [
                  {
                      value: 'checks' as const,
                      label: t('inspector.checks'),
                      count: checkCount,
                  },
              ]
            : []),
        { value: 'info', label: t('inspector.info') },
    ];
    const items = { table, openId, onOpen: setOpenId, newId };
    const content = 'mt-0 flex min-h-0 flex-1 flex-col';

    return (
        <>
            <InspectorHeader
                icon={
                    <ObjectChip
                        kind={table.isView ? 'view' : 'table'}
                        color={table.color}
                        className={headerChip}
                    />
                }
                kind={t(
                    table.isView ? 'add_objects.view' : 'add_objects.table'
                )}
                name={table.name}
                onRename={(name) => updateTable(table.id, { name })}
                detail={table.schema || defaultSchemas[databaseType]}
                onShowOnCanvas={() => focusOnTable(table.id)}
                menu={menu}
            />
            <Tabs
                value={
                    tabs.some(({ value }) => value === lastTab)
                        ? lastTab
                        : 'columns'
                }
                onValueChange={(value) => showTab(value as TableTab)}
                className="flex min-h-0 flex-1 flex-col"
            >
                <TabsList variant="line" className="shrink-0 max-md:h-11">
                    {tabs.map(({ value, label, count }) => (
                        <TabsTrigger key={value} value={value}>
                            {label}
                            {count === undefined ? null : (
                                <span className="font-normal text-muted-foreground tabular-nums">
                                    {count}
                                </span>
                            )}
                        </TabsTrigger>
                    ))}
                </TabsList>
                <TabsContent value="columns" className={content}>
                    <ColumnsTab {...items} onAdd={addColumn} />
                </TabsContent>
                <TabsContent value="indexes" className={content}>
                    <IndexesTab
                        {...items}
                        onAdd={addNewIndex}
                        onAddUnique={addUniqueConstraint}
                    />
                </TabsContent>
                <TabsContent value="checks" className={content}>
                    <ChecksTab {...items} onAdd={addCheck} />
                </TabsContent>
                <TabsContent value="info" className={content}>
                    <InfoTab table={table} />
                </TabsContent>
            </Tabs>
        </>
    );
};
