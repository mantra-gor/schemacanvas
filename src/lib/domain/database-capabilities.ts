import { DatabaseType } from './database-type';

export interface DatabaseCapabilities {
    supportsArrays?: boolean;
    supportsCustomTypes?: boolean;
    supportsSchemas?: boolean;
    supportsComments?: boolean;
    supportsCheckConstraints?: boolean;
    /** False when the database has no user-defined secondary indexes. */
    supportsIndexes?: boolean;
}

export const DATABASE_CAPABILITIES: Record<DatabaseType, DatabaseCapabilities> =
    {
        [DatabaseType.POSTGRESQL]: {
            supportsArrays: true,
            supportsCustomTypes: true,
            supportsSchemas: true,
            supportsComments: true,
            supportsCheckConstraints: true,
        },
        [DatabaseType.COCKROACHDB]: {
            supportsArrays: true,
            supportsCustomTypes: true,
            supportsSchemas: true,
            supportsComments: true,
            supportsCheckConstraints: true,
        },
        [DatabaseType.MYSQL]: {
            supportsCheckConstraints: true,
        },
        [DatabaseType.MARIADB]: {
            supportsCheckConstraints: true,
        },
        [DatabaseType.SQL_SERVER]: {
            supportsSchemas: true,
            supportsCheckConstraints: true,
        },
        [DatabaseType.SQLITE]: {
            supportsCheckConstraints: true,
        },
        [DatabaseType.CLICKHOUSE]: {
            supportsArrays: true,
            supportsSchemas: true,
            supportsCheckConstraints: true,
        },
        [DatabaseType.ORACLE]: {
            supportsSchemas: true,
            supportsComments: true,
            supportsCheckConstraints: true,
        },
        [DatabaseType.SNOWFLAKE]: {
            supportsSchemas: true,
            supportsComments: true,
            supportsCheckConstraints: true,
            supportsIndexes: false,
        },
        [DatabaseType.BIGQUERY]: {
            supportsArrays: true,
            supportsSchemas: true,
            supportsComments: true,
            supportsIndexes: false,
        },
        [DatabaseType.GENERIC]: {},
    };

export const getDatabaseCapabilities = (
    databaseType: DatabaseType
): DatabaseCapabilities => {
    return DATABASE_CAPABILITIES[databaseType];
};

export const databaseSupportsArrays = (databaseType: DatabaseType): boolean => {
    return getDatabaseCapabilities(databaseType).supportsArrays ?? false;
};

export const supportsCustomTypes = (databaseType: DatabaseType): boolean => {
    return getDatabaseCapabilities(databaseType).supportsCustomTypes ?? false;
};

export const supportsCheckConstraints = (
    databaseType: DatabaseType
): boolean => {
    return (
        getDatabaseCapabilities(databaseType).supportsCheckConstraints ?? false
    );
};

export const supportsIndexes = (databaseType: DatabaseType): boolean => {
    return getDatabaseCapabilities(databaseType).supportsIndexes ?? true;
};
