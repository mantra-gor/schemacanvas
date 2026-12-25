import { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import { fromPostgres } from './dialect-importers/postgresql/postgresql';
import { fromPostgresDump } from './dialect-importers/postgresql/postgresql-dump';

import { fromSQLServer } from './dialect-importers/sqlserver/sqlserver';
import { fromSQLite } from './dialect-importers/sqlite/sqlite';
import { fromOracle } from './dialect-importers/oracle/oracle';
import type { SQLParserResult } from './common';
import { buildDiagram } from './build-diagram';
import { fromMySQL } from './dialect-importers/mysql/mysql';
import { fromClickHouse } from './dialect-importers/clickhouse/clickhouse';
import { fromSnowflake } from './dialect-importers/snowflake/snowflake';
import { fromBigQuery } from './dialect-importers/bigquery/bigquery';
import { parseDDL } from './ddl/ddl-parser';
import { applyDDL } from './ddl/apply-ddl';
import { detectDatabaseType } from './detect-database-type';
import {
    assertHasTables,
    problemWarnings,
    SQLImportError,
} from './ddl/import-ddl';

export { detectDatabaseType, SQLImportError };

/**
 * Detect if SQL content is from pg_dump format
 * @param sqlContent SQL content as string
 * @returns boolean indicating if the SQL is likely from pg_dump
 */
function isPgDumpFormat(sqlContent: string): boolean {
    // pg_dump output often contains specific markers
    const pgDumpMarkers = [
        'SET statement_timeout',
        'SET lock_timeout',
        'SET client_encoding',
        'SET standard_conforming_strings',
        'SELECT pg_catalog.set_config',
        'ALTER TABLE ONLY',
        'COMMENT ON EXTENSION',
    ];

    // Check for specific pg_dump patterns
    for (const marker of pgDumpMarkers) {
        if (sqlContent.includes(marker)) {
            return true;
        }
    }

    // Check for other pg_dump patterns like COPY statements or specific comments
    if (
        (sqlContent.includes('COPY') && sqlContent.includes('FROM stdin')) ||
        sqlContent.match(/--\s+Name:.*Type:/i)
    ) {
        return true;
    }

    return false;
}

const parseWithDialectParser = async (
    sqlContent: string,
    databaseType: DatabaseType
): Promise<SQLParserResult> => {
    switch (databaseType) {
        case DatabaseType.POSTGRESQL:
        case DatabaseType.COCKROACHDB:
            // CockroachDB uses PostgreSQL-compatible syntax
            return isPgDumpFormat(sqlContent)
                ? fromPostgresDump(sqlContent)
                : fromPostgres(sqlContent);
        case DatabaseType.MYSQL:
        case DatabaseType.MARIADB:
            return fromMySQL(sqlContent);
        case DatabaseType.SQL_SERVER:
            return fromSQLServer(sqlContent);
        case DatabaseType.SQLITE:
            return fromSQLite(sqlContent);
        case DatabaseType.ORACLE:
            return fromOracle(sqlContent);
        case DatabaseType.CLICKHOUSE:
            return fromClickHouse(sqlContent);
        case DatabaseType.SNOWFLAKE:
            return fromSnowflake(sqlContent);
        case DatabaseType.BIGQUERY:
            return fromBigQuery(sqlContent);
        default:
            throw new Error(`Unsupported database type: ${databaseType}`);
    }
};

const usesDDLParserOnly = (databaseType: DatabaseType) =>
    databaseType === DatabaseType.CLICKHOUSE ||
    databaseType === DatabaseType.SNOWFLAKE ||
    databaseType === DatabaseType.BIGQUERY;

/**
 * Reads a script with the DDL parser. The older parser of the dialect only
 * helps out with tables that one could not read. Throws when nothing can be
 * imported.
 */
export async function parseSQLScript(
    sqlContent: string,
    sourceDatabaseType: DatabaseType
): Promise<SQLParserResult & { warnings: string[] }> {
    if (usesDDLParserOnly(sourceDatabaseType)) {
        const result = await parseWithDialectParser(
            sqlContent,
            sourceDatabaseType
        );
        return { ...result, warnings: result.warnings ?? [] };
    }

    const ddl = parseDDL(sqlContent, sourceDatabaseType);
    const isIncomplete =
        ddl.tables.length === 0 ||
        ddl.unreadTables > 0 ||
        ddl.problems.length > 0;
    let fallback: SQLParserResult | undefined;
    if (isIncomplete) {
        try {
            fallback = await parseWithDialectParser(
                sqlContent,
                sourceDatabaseType
            );
        } catch (error) {
            const [problem] = ddl.problems;
            if (ddl.tables.length === 0 && !problem) throw error;
        }
    }

    const result = applyDDL(ddl, sourceDatabaseType, fallback);
    assertHasTables(result, ddl);
    return {
        ...result,
        warnings: [...problemWarnings(ddl), ...(result.warnings ?? [])],
    };
}

/**
 * Parse SQL statements and convert to a Diagram object, with the warnings
 * the user should see about what was skipped or approximated.
 */
export async function sqlImportToDiagramWithWarnings({
    sqlContent,
    sourceDatabaseType,
    targetDatabaseType = DatabaseType.GENERIC,
}: {
    sqlContent: string;
    sourceDatabaseType: DatabaseType;
    targetDatabaseType: DatabaseType;
}): Promise<{ diagram: Diagram; warnings: string[] }> {
    // If source database type is GENERIC, try to auto-detect the type
    if (sourceDatabaseType === DatabaseType.GENERIC) {
        sourceDatabaseType =
            detectDatabaseType(sqlContent) ?? DatabaseType.POSTGRESQL;
    }

    return buildDiagram(
        await parseSQLScript(sqlContent, sourceDatabaseType),
        sourceDatabaseType,
        targetDatabaseType
    );
}

/**
 * Parse SQL statements and convert to a Diagram object
 * @param sqlContent SQL content as string
 * @param sourceDatabaseType Source database type
 * @param targetDatabaseType Target database type for the diagram
 * @returns Diagram object
 */
export async function sqlImportToDiagram(params: {
    sqlContent: string;
    sourceDatabaseType: DatabaseType;
    targetDatabaseType: DatabaseType;
}): Promise<Diagram> {
    return (await sqlImportToDiagramWithWarnings(params)).diagram;
}

/**
 * Parse SQL and identify any errors
 * @param sqlContent SQL content as string
 * @param sourceDatabaseType Source database type
 * @returns Object with success status and error information
 */
export async function parseSQLError({
    sqlContent,
    sourceDatabaseType,
}: {
    sqlContent: string;
    sourceDatabaseType: DatabaseType;
}): Promise<{
    success: boolean;
    error?: string;
    line?: number;
    column?: number;
}> {
    try {
        await parseSQLScript(sqlContent, sourceDatabaseType);
        return { success: true };
    } catch (error: unknown) {
        // Extract line and column information from the error message
        let line: number | undefined;
        let column: number | undefined;
        let errorMessage: string;

        // Type guard to check if error is an object with a message property
        if (error instanceof Error) {
            errorMessage = error.message;

            // Parse error location if available
            const lineMatch = error.message.match(/line\s*(\d+)/i);
            if (lineMatch && lineMatch[1]) {
                line = parseInt(lineMatch[1], 10);
            }

            const columnMatch = error.message.match(/column\s*(\d+)/i);
            if (columnMatch && columnMatch[1]) {
                column = parseInt(columnMatch[1], 10);
            }

            // Clean up error message if needed
            if (error.message.includes('Error parsing')) {
                // Extract everything after the colon using regex
                const match = error.message.match(/Error parsing[^:]*:(.*)/);
                if (match && match[1]) {
                    errorMessage = match[1].trim();
                }
            }
        } else {
            // Fallback for non-Error objects
            errorMessage = String(error);
        }

        return {
            success: false,
            error: errorMessage,
            line,
            column,
        };
    }
}
