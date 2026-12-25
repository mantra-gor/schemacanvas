import React from 'react';
import { Database } from 'lucide-react';
import bigqueryLogo from '@/assets/databases/bigquery.svg';
import clickhouseLogo from '@/assets/databases/clickhouse.svg';
import cockroachdbLogo from '@/assets/databases/cockroachdb.svg';
import mariadbLogo from '@/assets/databases/mariadb.svg';
import mysqlLogo from '@/assets/databases/mysql.svg';
import oracleLogo from '@/assets/databases/oracle.svg';
import postgresqlLogo from '@/assets/databases/postgresql.svg';
import snowflakeLogo from '@/assets/databases/snowflake.svg';
import sqlServerLogo from '@/assets/databases/sql-server.svg';
import sqliteLogo from '@/assets/databases/sqlite.svg';
import { databaseTypeToLabelMap } from '@/lib/databases';
import type { DatabaseEdition } from '@/lib/domain/database-edition';
import { databaseEditionToLabelMap } from '@/lib/domain/database-edition';
import { DatabaseType } from '@/lib/domain/database-type';
import { cn } from '@/lib/utils';

/** "Generic SQL" is no product and has no logo. */
const logos: Record<DatabaseType, string | undefined> = {
    [DatabaseType.POSTGRESQL]: postgresqlLogo,
    [DatabaseType.MYSQL]: mysqlLogo,
    [DatabaseType.MARIADB]: mariadbLogo,
    [DatabaseType.SQLITE]: sqliteLogo,
    [DatabaseType.SQL_SERVER]: sqlServerLogo,
    [DatabaseType.ORACLE]: oracleLogo,
    [DatabaseType.COCKROACHDB]: cockroachdbLogo,
    [DatabaseType.CLICKHOUSE]: clickhouseLogo,
    [DatabaseType.SNOWFLAKE]: snowflakeLogo,
    [DatabaseType.BIGQUERY]: bigqueryLogo,
    [DatabaseType.GENERIC]: undefined,
};

const sizes = {
    sm: 'size-6 rounded-md p-0.5',
    md: 'size-8 rounded-md p-1',
    lg: 'size-10 rounded-lg p-1.5',
};

export interface DatabaseIconProps {
    databaseType: DatabaseType;
    databaseEdition?: DatabaseEdition;
    size?: keyof typeof sizes;
    className?: string;
}

/** The logo of a database on a tile that is light in both themes. */
export const DatabaseIcon: React.FC<DatabaseIconProps> = ({
    databaseType,
    databaseEdition,
    size = 'sm',
    className,
}) => {
    const logo = logos[databaseType];

    return (
        <span
            role="img"
            aria-label={
                databaseEdition
                    ? `${databaseTypeToLabelMap[databaseType]} (${databaseEditionToLabelMap[databaseEdition]})`
                    : databaseTypeToLabelMap[databaseType]
            }
            className={cn(
                'inline-flex shrink-0 items-center justify-center border bg-database align-middle text-database-foreground select-none',
                sizes[size],
                className
            )}
        >
            {logo ? (
                <img
                    src={logo}
                    alt=""
                    draggable={false}
                    className="size-full object-contain"
                />
            ) : (
                <Database aria-hidden="true" className="size-full p-px" />
            )}
        </span>
    );
};
