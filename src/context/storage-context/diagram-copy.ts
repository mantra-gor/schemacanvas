import { cloneDiagram } from '@/lib/clone';
import type { Diagram } from '@/lib/domain/diagram';
import type { DiagramFilter } from '@/lib/domain/diagram-filter/diagram-filter';

/** Copies a diagram under new ids, so both can be edited independently. */
export const copyDiagram = (
    source: Diagram,
    sourceFilter: DiagramFilter | undefined,
    name: string
): { diagram: Diagram; filter: DiagramFilter | undefined } => {
    const { diagram, idsMap } = cloneDiagram(source);
    const now = new Date();

    return {
        diagram: {
            ...diagram,
            name,
            createdAt: now,
            updatedAt: now,
            tables: diagram.tables?.map((table) =>
                table.parentAreaId
                    ? {
                          ...table,
                          parentAreaId:
                              idsMap.get(table.parentAreaId) ??
                              table.parentAreaId,
                      }
                    : table
            ),
        },
        filter: sourceFilter && {
            ...sourceFilter,
            tableIds: sourceFilter.tableIds
                ?.map((id) => idsMap.get(id))
                .filter((id): id is string => id !== undefined),
        },
    };
};
