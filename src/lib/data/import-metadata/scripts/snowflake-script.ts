/**
 * Key columns are not in INFORMATION_SCHEMA, so a Snowflake Scripting block
 * reads them from SHOW ... KEYS. Everything it runs is read-only. OBJECT_CONSTRUCT
 * leaves NULL out.
 */
export const snowflakeQuery = `-- Select the database first, e.g.  USE DATABASE MY_DB;
-- Then run this block and copy the single value it returns.
EXECUTE IMMEDIATE $$
DECLARE
    pk_info VARIANT;
    unique_keys VARIANT;
    fk_info VARIANT;
    result VARCHAR;
BEGIN
    SHOW PRIMARY KEYS IN DATABASE;
    SELECT COALESCE(ARRAY_AGG(OBJECT_CONSTRUCT(
               'schema', "schema_name",
               'table', "table_name",
               'name', "constraint_name",
               'column', "column_name",
               'position', "key_sequence"
           )), ARRAY_CONSTRUCT())
      INTO :pk_info
      FROM TABLE(RESULT_SCAN(LAST_QUERY_ID()))
     WHERE "schema_name" <> 'INFORMATION_SCHEMA';

    SHOW UNIQUE KEYS IN DATABASE;
    SELECT COALESCE(ARRAY_AGG(OBJECT_CONSTRUCT(
               'schema', "schema_name",
               'table', "table_name",
               'name', "constraint_name",
               'column', "column_name",
               'unique', TRUE,
               'column_position', "key_sequence"
           )), ARRAY_CONSTRUCT())
      INTO :unique_keys
      FROM TABLE(RESULT_SCAN(LAST_QUERY_ID()))
     WHERE "schema_name" <> 'INFORMATION_SCHEMA';

    SHOW IMPORTED KEYS IN DATABASE;
    SELECT COALESCE(ARRAY_AGG(OBJECT_CONSTRUCT(
               'schema', "fk_schema_name",
               'table', "fk_table_name",
               'column', "fk_column_name",
               'position', "key_sequence",
               'foreign_key_name', "fk_name",
               'reference_schema', "pk_schema_name",
               'reference_table', "pk_table_name",
               'reference_column', "pk_column_name",
               'fk_def', 'ON UPDATE ' || "update_rule" || ' ON DELETE ' || "delete_rule"
           )), ARRAY_CONSTRUCT())
      INTO :fk_info
      FROM TABLE(RESULT_SCAN(LAST_QUERY_ID()))
     WHERE "fk_schema_name" <> 'INFORMATION_SCHEMA';

    SELECT TO_JSON(OBJECT_CONSTRUCT(
        'fk_info', :fk_info,
        'pk_info', :pk_info,
        'indexes', :unique_keys,
        'columns', (
            SELECT COALESCE(ARRAY_AGG(OBJECT_CONSTRUCT(
                       'schema', c.table_schema,
                       'table', c.table_name,
                       'name', c.column_name,
                       'type', CASE c.data_type
                           WHEN 'TEXT' THEN 'VARCHAR(' || c.character_maximum_length || ')'
                           WHEN 'NUMBER' THEN 'NUMBER(' || c.numeric_precision || ',' || c.numeric_scale || ')'
                           ELSE c.data_type
                       END,
                       'ordinal_position', c.ordinal_position,
                       'nullable', c.is_nullable = 'YES',
                       'default', c.column_default,
                       'comment', c.comment,
                       'is_identity', c.is_identity = 'YES'
                   )), ARRAY_CONSTRUCT())
              FROM information_schema.columns c
             WHERE c.table_schema <> 'INFORMATION_SCHEMA'),
        'tables', (
            SELECT COALESCE(ARRAY_AGG(OBJECT_CONSTRUCT(
                       'schema', t.table_schema,
                       'table', t.table_name,
                       'type', t.table_type,
                       'comment', t.comment
                   )), ARRAY_CONSTRUCT())
              FROM information_schema.tables t
             WHERE t.table_schema <> 'INFORMATION_SCHEMA'),
        'views', (
            SELECT COALESCE(ARRAY_AGG(OBJECT_CONSTRUCT(
                       'schema', v.table_schema,
                       'view_name', v.table_name,
                       'view_definition', v.view_definition
                   )), ARRAY_CONSTRUCT())
              FROM information_schema.views v
             WHERE v.table_schema <> 'INFORMATION_SCHEMA'),
        'database_name', CURRENT_DATABASE()
    )) INTO :result;

    RETURN result;
END;
$$;`;
