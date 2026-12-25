/**
 * ClickHouse keeps the statement that makes each table and view, with its
 * columns, keys and comments, so the result holds those and the import reads
 * them like a script. "quote" is explained in the query for MySQL.
 */
export const clickhouseQuery = `/* ClickHouse */
SELECT concat(
    '{"database_name":', toJSONString(currentDatabase()),
    ',"quote":', toJSONString('"'),
    ',"tables":[', arrayStringConcat(groupArray(concat(
        '{"schema":', toJSONString(database),
        ',"table":', toJSONString(name),
        ',"type":', multiIf(engine = 'View', '"VIEW"', engine = 'MaterializedView', '"MATERIALIZED VIEW"', '"TABLE"'),
        ',"sql":', toJSONString(create_table_query), '}'
    )), ','),
    ']}'
) AS metadata_json_to_import
FROM system.tables
WHERE lower(database) NOT IN ('system', 'information_schema')
    AND is_temporary = 0
    AND engine <> 'Dictionary'
    AND name NOT LIKE '.inner%';`;
