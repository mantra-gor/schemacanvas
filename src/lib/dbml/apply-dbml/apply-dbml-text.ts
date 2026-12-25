import type { Diagram } from '@/lib/domain/diagram';
import type { DatabaseType } from '@/lib/domain/database-type';
import type { DBTable } from '@/lib/domain/db-table';
import { getTableDimensions, getTableRect } from '@/lib/domain/db-table';
import { getBoundingRect, type Rect } from '@/lib/utils/rect-utils';
import { prepareForDBML, writeDBML } from '@/lib/dbml/dbml-export/dbml-writer';
import {
    importDBML,
    type DBMLImportResult,
} from '@/lib/dbml/dbml-import/dbml-import';
import { applyDBMLChanges } from './apply-dbml';

const GAP = 80;

/**
 * Tables that the DBML added get the importer's grid position, which can be
 * on top of what is already there. They are stacked in columns to the right
 * of the existing tables, areas and notes instead.
 */
export const placeNewTables = (
    tables: DBTable[],
    existingIds: ReadonlySet<string>,
    otherElements: readonly Rect[] = []
): DBTable[] => {
    const added = tables.filter((table) => !existingIds.has(table.id));
    const occupied = getBoundingRect([
        ...tables
            .filter((table) => existingIds.has(table.id))
            .map(getTableRect),
        ...otherElements,
    ]);
    if (!occupied || added.length === 0) {
        return tables;
    }

    const top = occupied.y;
    const columnHeight = Math.max(occupied.height, 600);

    const positions = new Map<string, { x: number; y: number }>();
    let x = occupied.x + occupied.width + GAP;
    let y = top;
    let columnWidth = 0;
    for (const table of added) {
        const { width, height } = getTableDimensions(table);
        if (y > top && y + height > top + columnHeight) {
            x += columnWidth + GAP;
            y = top;
            columnWidth = 0;
        }
        positions.set(table.id, { x, y });
        y += height + GAP;
        columnWidth = Math.max(columnWidth, width);
    }

    return tables.map((table) => {
        const position = positions.get(table.id);
        return position ? { ...table, ...position } : table;
    });
};

const uneditedBySource = new WeakMap<Diagram, DBMLImportResult>();

/** What the text of a diagram says, for comparison with the edited text */
const readUnedited = async (
    diagram: Diagram,
    databaseType: DatabaseType
): Promise<Diagram> => {
    const unedited =
        uneditedBySource.get(diagram) ??
        (await importDBML(
            writeDBML(prepareForDBML(diagram), { inline: false }),
            { databaseType }
        ));
    uneditedBySource.set(diagram, unedited);
    return unedited.diagram;
};

/**
 * The diagram that results from editing `sourceDiagram` as DBML. Layout,
 * areas, notes and everything DBML cannot express come from the source.
 * Rejects with the DBML parse error when the text is invalid.
 */
export const applyDBMLText = async ({
    sourceDiagram,
    dbml,
    databaseType,
}: {
    sourceDiagram: Diagram;
    dbml: string;
    databaseType: DatabaseType;
}): Promise<{ diagram: Diagram; warnings: string[] }> => {
    const edited = await importDBML(dbml, { databaseType });
    const result = applyDBMLChanges({
        sourceDiagram,
        baseDiagram: await readUnedited(sourceDiagram, databaseType),
        targetDiagram: edited.diagram,
        generatedNames: edited.generatedNames,
    });

    return {
        diagram: {
            ...result,
            tables: placeNewTables(
                result.tables ?? [],
                new Set((sourceDiagram.tables ?? []).map((table) => table.id)),
                [...(sourceDiagram.areas ?? []), ...(sourceDiagram.notes ?? [])]
            ),
        },
        warnings: edited.warnings,
    };
};
