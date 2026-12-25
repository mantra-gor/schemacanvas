import { DatabaseClient } from '../../../domain/database-clients';
import { DatabaseEdition } from '../../../domain/database-edition';

/** Leaves out the tables that SQLite and Cloudflare D1 keep for themselves */
const ownTables = (alias: string) =>
    `substr(${alias}.name, 1, 7) <> 'sqlite_' AND substr(${alias}.name, 1, 4) <> '_cf_'`;

/**
 * SQLite keeps the statements that made the schema, so the result holds those
 * and the import reads them like a script. A statement can end in a comment,
 * so each one gets lines of its own.
 *
 * The query must work inside double quotes on a command line: no double
 * quotes, dollar signs, backslashes, backticks, percent or exclamation marks.
 */
const sqliteQuery = `SELECT json_object(
    'tables', (
        SELECT json_group_array(json_object(
            'table', t.name,
            'sql', t.sql || COALESCE((
                SELECT group_concat(char(10) || ';' || char(10) || i.sql, '')
                FROM sqlite_master i
                WHERE i.type = 'index' AND i.tbl_name = t.name AND i.sql IS NOT NULL
            ), '')
        ))
        FROM sqlite_master t
        WHERE t.type = 'table' AND ${ownTables('t')}
    ),
    'views', (
        SELECT json_group_array(json_object('view_name', v.name, 'sql', v.sql))
        FROM sqlite_master v
        WHERE v.type = 'view' AND ${ownTables('v')}
    )
) AS metadata_json_to_import;`;

const wranglerCommand = `wrangler d1 execute YOUR_DB_NAME --remote --json --command "${sqliteQuery
    .replace(/\s+/g, ' ')
    .replace(/\( | \)/g, (space) => space.trim())}"`;

export const getSQLiteQuery = ({
    databaseEdition,
    databaseClient,
}: {
    databaseEdition?: DatabaseEdition;
    databaseClient?: DatabaseClient;
} = {}): string => {
    if (databaseEdition !== DatabaseEdition.SQLITE_CLOUDFLARE_D1) {
        return `/* SQLite */\n${sqliteQuery}`;
    }
    return databaseClient === DatabaseClient.SQLITE_WRANGLER
        ? wranglerCommand
        : `/* Cloudflare D1 */\n${sqliteQuery}`;
};
