import { Columns3, Copy, FolderInput, ListTree, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDiagram } from '@/hooks/use-diagram';
import { useLayout } from '@/hooks/use-layout';
import type { DBTable } from '@/lib/domain/db-table';
import { generateId } from '@/lib/utils';
import { preparePaste } from '../../canvas/clipboard/clipboard';
import type { MenuEntry } from '../../top-bar/menu/menu-entries';
import { useChangeSchema } from './use-change-schema';

const DISTANCE_OF_COPY = { x: 30, y: 50 };

/** What can be done with a table or a view as a whole. */
export const useTableMenu = (
    table: DBTable,
    { addColumn, addIndex }: { addColumn: () => void; addIndex: () => void }
): MenuEntry[] => {
    const { t } = useTranslation();
    const {
        tables,
        relationships,
        areas,
        notes,
        customTypes,
        databaseType,
        readonly,
        addTables,
        removeTable,
    } = useDiagram();
    const { inspect } = useLayout();
    const changeSchema = useChangeSchema(table);

    if (readonly) return [];

    const duplicate = async () => {
        const [copy] = preparePaste({
            envelope: {
                databaseType,
                tables: [table],
                relationships: [],
                dependencies: [],
                areas: [],
                notes: [],
                customTypes: [],
            },
            target: {
                databaseType,
                tables,
                relationships,
                areas,
                notes,
                customTypes,
            },
            offset: DISTANCE_OF_COPY,
            generateId,
        }).tables;
        await addTables([copy]);
        inspect({ kind: 'table', id: copy.id });
    };

    const text = 'side_panel.tables_section.table.table_actions';
    return [
        {
            type: 'action',
            label: t(`${text}.add_field`),
            icon: Columns3,
            onSelect: addColumn,
        },
        ...(table.isView
            ? []
            : [
                  {
                      type: 'action' as const,
                      label: t(`${text}.add_index`),
                      icon: ListTree,
                      onSelect: addIndex,
                  },
              ]),
        { type: 'separator' },
        ...(changeSchema
            ? [
                  {
                      type: 'action' as const,
                      label: t(`${text}.change_schema`),
                      icon: FolderInput,
                      onSelect: changeSchema,
                  },
              ]
            : []),
        {
            type: 'action',
            label: t(
                table.isView
                    ? `${text}.duplicate_view`
                    : `${text}.duplicate_table`
            ),
            icon: Copy,
            onSelect: () => void duplicate(),
        },
        { type: 'separator' },
        {
            type: 'action',
            label: t(
                table.isView ? `${text}.delete_view` : `${text}.delete_table`
            ),
            icon: Trash2,
            onSelect: () => void removeTable(table.id),
            destructive: true,
        },
    ];
};
