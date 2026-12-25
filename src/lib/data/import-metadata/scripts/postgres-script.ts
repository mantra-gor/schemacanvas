import { DatabaseClient } from '../../../domain/database-clients';
import {
    DatabaseEdition,
    databaseEditionToLabelMap,
} from '../../../domain/database-edition';
import { buildCatalogQuery } from './postgres-catalog';

/** Leaves out the schemas that belong to the hosting service */
const editionSchemas: Partial<Record<DatabaseEdition, string>> = {
    [DatabaseEdition.POSTGRESQL_SUPABASE]: `n.nspname NOT IN ('_analytics', '_realtime', 'auth', 'extensions', 'graphql', 'graphql_public', 'pgbouncer',
          'pgsodium', 'pgsodium_masks', 'realtime', 'storage', 'supabase_functions', 'supabase_migrations', 'vault')`,
    [DatabaseEdition.POSTGRESQL_TIMESCALE]: `NOT n.nspname ~ '^_?timescaledb_'`,
};

/** Works from PostgreSQL 9.5 on */
export const getPostgresQuery = ({
    databaseEdition,
    databaseClient,
}: {
    databaseEdition?: DatabaseEdition;
    databaseClient?: DatabaseClient;
} = {}): string => {
    const query = buildCatalogQuery({
        title: databaseEdition
            ? databaseEditionToLabelMap[databaseEdition]
            : 'PostgreSQL',
        schemas: databaseEdition && editionSchemas[databaseEdition],
    });
    if (databaseClient !== DatabaseClient.POSTGRESQL_PSQL) return query;
    // On one line it works in every shell, the Windows ones too
    const oneLine = query.replace(/\s*\n\s*/g, ' ');
    return `psql -h HOST_NAME -p PORT -U USER_NAME -d DATABASE_NAME -t -A -c "${oneLine}" > output.json`;
};
