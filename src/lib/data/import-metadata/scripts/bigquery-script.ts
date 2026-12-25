const DATASET = '`your_project.your_dataset`.INFORMATION_SCHEMA';

/**
 * BigQuery keeps the statement that makes each table and view, so the result
 * holds those and the import reads them like a script. The keys are read from
 * their own views as well, for statements that leave them out, and so are the
 * columns of views, because the statement of a view does not tell their types.
 */
export const bigqueryQuery = `-- Replace every your_project.your_dataset below with your project and dataset
-- (for example my-project.shop), run the query and copy the single value it returns.
WITH primary_keys AS (
    SELECT k.table_schema, k.table_name, k.column_name, k.ordinal_position
    FROM ${DATASET}.TABLE_CONSTRAINTS c
    JOIN ${DATASET}.KEY_COLUMN_USAGE k
        ON k.constraint_name = c.constraint_name AND k.table_name = c.table_name
    WHERE c.constraint_type = 'PRIMARY KEY'
),
foreign_keys AS (
    SELECT
        k.table_schema, k.table_name, k.column_name, k.constraint_name, k.ordinal_position,
        r.table_schema AS reference_schema, r.table_name AS reference_table,
        p.column_name AS reference_column
    FROM ${DATASET}.TABLE_CONSTRAINTS c
    JOIN ${DATASET}.KEY_COLUMN_USAGE k
        ON k.constraint_name = c.constraint_name AND k.table_name = c.table_name
    JOIN (
        SELECT DISTINCT constraint_name, table_schema, table_name
        FROM ${DATASET}.CONSTRAINT_COLUMN_USAGE
    ) r ON r.constraint_name = c.constraint_name
    JOIN primary_keys p
        ON p.table_schema = r.table_schema AND p.table_name = r.table_name
        AND p.ordinal_position = k.position_in_unique_constraint
    WHERE c.constraint_type = 'FOREIGN KEY'
)
SELECT TO_JSON_STRING(STRUCT(
    'your_project.your_dataset' AS database_name,
    ARRAY(
        SELECT AS STRUCT
            table_schema AS schema, table_name AS \`table\`, table_type AS type, ddl AS \`sql\`
        FROM ${DATASET}.TABLES
        ORDER BY table_name
    ) AS tables,
    ARRAY(
        SELECT AS STRUCT
            c.table_schema AS schema, c.table_name AS \`table\`, c.column_name AS name,
            c.ordinal_position, c.data_type AS type, c.is_nullable = 'YES' AS nullable
        FROM ${DATASET}.COLUMNS c
        JOIN ${DATASET}.TABLES t ON t.table_name = c.table_name
        WHERE t.table_type LIKE '%VIEW' AND c.ordinal_position IS NOT NULL
    ) AS columns,
    ARRAY(
        SELECT AS STRUCT
            table_schema AS schema, table_name AS \`table\`, column_name AS \`column\`,
            ordinal_position AS position
        FROM primary_keys
    ) AS pk_info,
    ARRAY(
        SELECT AS STRUCT
            table_schema AS schema, table_name AS \`table\`, constraint_name AS foreign_key_name,
            column_name AS \`column\`, ordinal_position AS position,
            reference_schema, reference_table, reference_column
        FROM foreign_keys
    ) AS fk_info
)) AS metadata_json_to_import;`;
