import { DatabaseEdition } from '../../../domain/database-edition';
import { getMySQLParts } from './mysql-parts';

/**
 * MySQL builds the JSON, so any name, default or comment arrives as it is.
 * Works from MySQL 5.7.22 on; check constraints exist since 8.0.16.
 *
 * Some clients double the backslashes of the result. The value of "quote" is
 * no longer valid JSON then, so that never goes unnoticed.
 */
const buildQuery = (isVersion57: boolean): string => `/* MySQL ${
    isVersion57 ? '5.7' : '8.0.16 or later'
} */
SELECT JSON_OBJECT(
    'database_name', DATABASE(),
    'quote', '"',${getMySQLParts({
        listsRestrictAsDefault: isVersion57,
        checks: isVersion57
            ? undefined
            : {
                  fields: `
            'schema', t.table_schema,
            'table', t.table_name,
            'expression', c.check_clause`,
                  source: `information_schema.table_constraints t
        JOIN information_schema.check_constraints c
          ON c.constraint_schema = t.constraint_schema AND c.constraint_name = t.constraint_name
        WHERE t.table_schema = DATABASE() AND t.constraint_type = 'CHECK'`,
              },
    })
        .map(
            ({ key, fields, source }) => `
    '${key}', (
        SELECT COALESCE(JSON_ARRAYAGG(JSON_OBJECT(${fields}
        )), JSON_ARRAY())
        FROM ${source}
    )`
        )
        .join(',')}
) AS metadata_json_to_import;`;

export const getMySQLQuery = (
    options: {
        databaseEdition?: DatabaseEdition;
    } = {}
): string => buildQuery(options.databaseEdition === DatabaseEdition.MYSQL_5_7);
