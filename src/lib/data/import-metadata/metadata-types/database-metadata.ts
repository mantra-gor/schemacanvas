import { z } from 'zod';
import { normalizeDatabaseMetadata } from '../normalize-metadata';
import {
    formatZodError,
    parseJSONWithPosition,
} from '@/lib/import-method/format-errors';
import {
    CheckConstraintInfoSchema,
    type CheckConstraintInfo,
} from './check-constraint-info';
import { ForeignKeyInfoSchema, type ForeignKeyInfo } from './foreign-key-info';
import { PrimaryKeyInfoSchema, type PrimaryKeyInfo } from './primary-key-info';
import { ColumnInfoSchema, type ColumnInfo } from './column-info';
import { IndexInfoSchema, type IndexInfo } from './index-info';
import { TableInfoSchema, type TableInfo } from './table-info';
import { ViewInfoSchema, type ViewInfo } from './view-info';
import {
    DBCustomTypeInfoSchema,
    type DBCustomTypeInfo,
} from './custom-type-info';

/** What a metadata query returns, after normalizeDatabaseMetadata */
export interface DatabaseMetadata {
    database_name: string;
    tables: TableInfo[];
    views: ViewInfo[];
    columns: ColumnInfo[];
    pk_info: PrimaryKeyInfo[];
    fk_info: ForeignKeyInfo[];
    indexes: IndexInfo[];
    check_constraints: CheckConstraintInfo[];
    custom_types: DBCustomTypeInfo[];
}

export const DatabaseMetadataSchema: z.ZodType<DatabaseMetadata> = z.object({
    database_name: z.string(),
    tables: z.array(TableInfoSchema),
    views: z.array(ViewInfoSchema),
    columns: z.array(ColumnInfoSchema),
    pk_info: z.array(PrimaryKeyInfoSchema),
    fk_info: z.array(ForeignKeyInfoSchema),
    indexes: z.array(IndexInfoSchema),
    check_constraints: z.array(CheckConstraintInfoSchema),
    custom_types: z.array(DBCustomTypeInfoSchema),
});

const parseDatabaseMetadata = (
    input: unknown
): { metadata: DatabaseMetadata } | { error: string } => {
    const normalized = normalizeDatabaseMetadata(input);
    const result = DatabaseMetadataSchema.safeParse(normalized);
    return result.success
        ? { metadata: result.data }
        : {
              error: `The query result is not valid metadata: ${formatZodError(result.error, normalized)}`,
          };
};

/** Why the object is not usable metadata, or undefined when it is */
export const getDatabaseMetadataError = (obj: unknown): string | undefined => {
    const result = parseDatabaseMetadata(obj);
    return 'error' in result ? result.error : undefined;
};

export const isDatabaseMetadata = (obj: unknown): boolean =>
    getDatabaseMetadataError(obj) === undefined;

/** Parses, repairs and validates the output of a metadata query */
export const loadDatabaseMetadata = (jsonString: string): DatabaseMetadata => {
    const result = parseDatabaseMetadata(parseJSONWithPosition(jsonString));
    if ('error' in result) throw new Error(result.error);
    return result.metadata;
};
