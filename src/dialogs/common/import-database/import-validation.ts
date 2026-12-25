import type { ValidationResult } from '@/lib/data/sql-import/sql-validator';
import type { Diagram } from '@/lib/domain/diagram';
import { getForeignKeyGroupKey } from '@/pages/editor-page/canvas/canvas-layout';

/** What an import will bring into the diagram, or why it cannot */
export interface ImportValidation extends ValidationResult {
    columnCount?: number;
}

/** What to tell about a text that became this diagram */
export const describeDiagram = (
    { tables = [], relationships = [] }: Diagram,
    warnings: string[]
): ImportValidation => {
    const viewCount = tables.filter((table) => table.isView).length;
    return {
        isValid: true,
        errors: [],
        warnings: warnings.map((message) => ({ message, type: 'data_loss' })),
        tableCount: tables.length - viewCount,
        viewCount,
        columnCount: tables.reduce(
            (count, table) => count + table.fields.length,
            0
        ),
        // A composite foreign key has a row for each pair of columns
        relationshipCount: new Set(relationships.map(getForeignKeyGroupKey))
            .size,
    };
};
