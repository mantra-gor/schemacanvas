import { useDiagram } from '@/hooks/use-diagram';
import { useDialog } from '@/hooks/use-dialog';
import { defaultSchemas } from '@/lib/data/default-schemas';
import type { DBTable } from '@/lib/domain/db-table';

/**
 * Asks for another schema for a table. Undefined when the database has no
 * schemas.
 */
export const useChangeSchema = (table: DBTable): (() => void) | undefined => {
    const { schemas, databaseType, updateTablesState } = useDiagram();
    const { openTableSchemaDialog } = useDialog();
    const defaultSchema = defaultSchemas[databaseType];

    if (schemas.length === 0 && !defaultSchema) return undefined;

    return () =>
        openTableSchemaDialog({
            table,
            schemas,
            allowSchemaCreation: true,
            onConfirm: ({ schema }) =>
                updateTablesState((tables) =>
                    tables.map((other) => ({
                        ...other,
                        // The others are in the default schema until they
                        // name one
                        schema:
                            other.id === table.id
                                ? schema.name
                                : other.schema || defaultSchema,
                    }))
                ),
        });
};
