import { buildCatalogQuery } from './postgres-catalog';

/**
 * CockroachDB has the catalog of PostgreSQL, with a few additions: a hidden
 * `rowid` in tables without a primary key, and a hidden column with a check
 * for every hash-sharded index. Only its own view of the columns lists types
 * with all their details.
 */
export const cockroachdbQuery = buildCatalogQuery({
    title: 'CockroachDB',
    schemas: `n.nspname <> 'crdb_internal'`,
    columns: `left(a.attname, 14) <> 'crdb_internal_'
            AND NOT (a.attname = 'rowid' AND row_to_json(a) ->> 'attishidden' = 'true')`,
    columnJoin: `LEFT JOIN information_schema.columns y
            ON y.table_schema = r.nspname AND y.table_name = r.relname AND y.column_name = a.attname`,
    // The collation has a place of its own
    columnType: `COALESCE(split_part(y.crdb_sql_type, ' COLLATE ', 1), format_type(a.atttypid, a.atttypmod))`,
    indexType: `CASE WHEN pg_get_indexdef(i.indexrelid) LIKE '% USING HASH%' THEN 'hash' ELSE m.amname END`,
    checks: `pg_get_expr(k.conbin, k.conrelid) NOT LIKE '%crdb_internal_%'`,
});
