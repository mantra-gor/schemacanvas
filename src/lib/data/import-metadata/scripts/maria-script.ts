import { getMySQLParts } from './mysql-parts';

/**
 * Works from MariaDB 10.2.22 and 10.3.10 on. JSON_ARRAYAGG came later than
 * that, and GROUP_CONCAT cuts its result off at group_concat_max_len, so the
 * limit is raised first, for this session only. "quote" is explained in the
 * query for MySQL.
 */
export const mariaDBQuery = `/* MariaDB */
SET SESSION group_concat_max_len = 1073741824;
SELECT CONCAT(
    '{"database_name":', JSON_QUOTE(DATABASE()),
    ',"quote":', JSON_QUOTE('"'),${getMySQLParts({
        listsRestrictAsDefault: true,
        checks: {
            fields: `
            'schema', c.constraint_schema,
            'table', c.table_name,
            'expression', c.check_clause`,
            source: `information_schema.check_constraints c
        WHERE c.constraint_schema = DATABASE()`,
        },
    })
        .map(
            ({ key, fields, source }) => `
    ',"${key}":[', (
        SELECT COALESCE(GROUP_CONCAT(JSON_OBJECT(${fields}
        )), '')
        FROM ${source}
    ), ']',`
        )
        .join('')}
    '}'
) AS metadata_json_to_import;`;
