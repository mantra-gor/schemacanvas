/** One list of the result and the rows of information_schema it is made of */
interface QueryPart {
    key: string;
    /** Arguments of JSON_OBJECT */
    fields: string;
    source: string;
}

/**
 * What to read from information_schema about the current database. The names
 * and meanings are the same in MySQL and MariaDB, except where noted.
 */
export const getMySQLParts = ({
    listsRestrictAsDefault,
    checks,
}: {
    /** MySQL 5.7 and MariaDB: RESTRICT also stands for nothing specified */
    listsRestrictAsDefault: boolean;
    checks?: { fields: string; source: string };
}): QueryPart[] => {
    const actions =
        "CONCAT('ON DELETE ', r.delete_rule, ' ON UPDATE ', r.update_rule)";

    return [
        {
            key: 'tables',
            fields: `
            'schema', t.table_schema,
            'table', t.table_name,
            'type', IF(t.create_options LIKE '%partitioned%', 'PARTITIONED TABLE', 'TABLE'),
            'comment', t.table_comment`,
            source: `information_schema.tables t
        WHERE t.table_schema = DATABASE() AND t.table_type NOT LIKE '%VIEW'`,
        },
        {
            key: 'views',
            fields: `
            'schema', v.table_schema,
            'view_name', v.table_name,
            'view_definition', v.view_definition`,
            source: `information_schema.views v
        WHERE v.table_schema = DATABASE()`,
        },
        {
            key: 'columns',
            fields: `
            'schema', c.table_schema,
            'table', c.table_name,
            'name', c.column_name,
            'ordinal_position', c.ordinal_position,
            'type', c.column_type,
            'nullable', c.is_nullable = 'YES',
            'default', c.column_default,
            'extra', c.extra,
            'is_identity', c.extra LIKE '%auto_increment%',
            'is_generated', COALESCE(c.generation_expression, '') <> '',
            'collation', IF(c.collation_name <> t.table_collation, c.collation_name, NULL),
            'comment', c.column_comment`,
            source: `information_schema.columns c
        JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name
        WHERE c.table_schema = DATABASE()`,
        },
        {
            key: 'pk_info',
            fields: `
            'schema', s.table_schema,
            'table', s.table_name,
            'column', s.column_name,
            'position', s.seq_in_index`,
            source: `information_schema.statistics s
        WHERE s.table_schema = DATABASE() AND s.index_name = 'PRIMARY'`,
        },
        {
            key: 'fk_info',
            fields: `
            'schema', k.table_schema,
            'table', k.table_name,
            'foreign_key_name', k.constraint_name,
            'column', k.column_name,
            'position', k.ordinal_position,
            'reference_schema', k.referenced_table_schema,
            'reference_table', k.referenced_table_name,
            'reference_column', k.referenced_column_name,
            'fk_def', ${listsRestrictAsDefault ? `REPLACE(${actions}, 'RESTRICT', 'NO ACTION')` : actions}`,
            source: `information_schema.key_column_usage k
        JOIN information_schema.referential_constraints r
          ON r.constraint_schema = k.constraint_schema AND r.constraint_name = k.constraint_name AND r.table_name = k.table_name
        WHERE k.table_schema = DATABASE() AND k.referenced_table_name IS NOT NULL`,
        },
        {
            key: 'indexes',
            fields: `
            'schema', s.table_schema,
            'table', s.table_name,
            'name', s.index_name,
            'column', s.column_name,
            'column_position', s.seq_in_index,
            'unique', s.non_unique = 0,
            'index_type', s.index_type`,
            source: `information_schema.statistics s
        WHERE s.table_schema = DATABASE() AND s.index_name <> 'PRIMARY'`,
        },
        ...(checks ? [{ key: 'check_constraints', ...checks }] : []),
    ];
};
