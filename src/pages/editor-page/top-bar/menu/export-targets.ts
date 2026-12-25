import { DatabaseType } from '@/lib/domain/database-type';

/** Every SQL export target, with the dialect of the open diagram first. */
export const getSQLExportTargets = (
    currentDatabaseType: DatabaseType
): DatabaseType[] => [
    currentDatabaseType,
    ...Object.values(DatabaseType).filter(
        (databaseType) =>
            databaseType !== currentDatabaseType &&
            databaseType !== DatabaseType.GENERIC
    ),
    ...(currentDatabaseType !== DatabaseType.GENERIC
        ? [DatabaseType.GENERIC]
        : []),
];
