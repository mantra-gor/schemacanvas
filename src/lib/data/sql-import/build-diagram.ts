import type { DatabaseType } from '@/lib/domain/database-type';
import { getTableIndexesWithPrimaryKey } from '@/lib/domain/db-index';
import { adjustTablePositions } from '@/lib/domain/db-table';
import type { Diagram } from '@/lib/domain/diagram';
import { convertToDiagram, type SQLParserResult } from './common';

/**
 * Makes a diagram, with every table in its place, of what an importer read.
 * The warnings name what could not be carried over.
 */
export const buildDiagram = (
    result: SQLParserResult,
    sourceDatabaseType: DatabaseType,
    targetDatabaseType: DatabaseType = sourceDatabaseType
): { diagram: Diagram; warnings: string[] } => {
    const warnings = [...(result.warnings ?? [])];
    const diagram = convertToDiagram(
        result,
        sourceDatabaseType,
        targetDatabaseType,
        warnings
    );
    const tables = adjustTablePositions({
        tables: diagram.tables ?? [],
        relationships: diagram.relationships ?? [],
        mode: 'perSchema',
    })
        .map((table) => ({
            ...table,
            indexes: getTableIndexesWithPrimaryKey({ table }),
        }))
        .sort(
            (a, b) =>
                Number(a.isView) - Number(b.isView) ||
                a.name.localeCompare(b.name)
        );

    return {
        diagram: { ...diagram, tables },
        warnings: [...new Set(warnings)],
    };
};
