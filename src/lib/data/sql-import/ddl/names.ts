import { DatabaseType } from '@/lib/domain/database-type';
import { isPostgresFamily } from '@/lib/data/sql-export/engine/dialects';
import type { DDLName } from './ddl-types';

export const splitPath = (parts: string[]): DDLName => ({
    parts,
    name: parts[parts.length - 1],
    schema: parts.length > 1 ? parts[parts.length - 2] : undefined,
});

export const sameText = (
    a: string | undefined,
    b: string | undefined
): boolean => a?.toLowerCase() === b?.toLowerCase();

/** The one with exactly this name, or else one that is written differently */
export const findByName = <T extends { name: string }>(
    items: T[],
    name: string | undefined
): T | undefined =>
    items.find((item) => item.name === name) ??
    items.find((item) => sameText(item.name, name));

/** Whether "Id" and id can be two columns of the same table */
export const hasCaseSensitiveColumns = (databaseType: DatabaseType): boolean =>
    isPostgresFamily(databaseType) ||
    databaseType === DatabaseType.ORACLE ||
    databaseType === DatabaseType.SNOWFLAKE ||
    databaseType === DatabaseType.CLICKHOUSE;

/** A missing schema stands for whichever one there is */
export const sameName = (a: DDLName, b: DDLName): boolean =>
    sameText(a.name, b.name) &&
    (!a.schema || !b.schema || sameText(a.schema, b.schema));
