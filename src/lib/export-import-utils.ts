import type { ZodIssue } from 'zod';
import { cloneDiagram } from './clone';
import { diagramSchema, type Diagram } from './domain/diagram';
import { generateDiagramId, generateId } from './utils';
import {
    formatZodError,
    parseJSONWithPosition,
} from './import-method/format-errors';

export const runningIdGenerator = (): (() => string) => {
    let id = 0;
    return () => (id++).toString();
};

export const cloneDiagramWithRunningIds = (
    diagram: Diagram
): { diagram: Diagram; idsMap: Map<string, string> } => {
    const { diagram: clonedDiagram, idsMap } = cloneDiagram(diagram, {
        generateId: runningIdGenerator(),
    });

    return { diagram: clonedDiagram, idsMap };
};

const cloneDiagramWithIds = (diagram: Diagram): Diagram => ({
    ...cloneDiagram(diagram).diagram,
    id: generateDiagramId(),
});

export const diagramToJSONOutput = (diagram: Diagram): string => {
    const clonedDiagram = cloneDiagramWithRunningIds(diagram).diagram;
    return JSON.stringify(clonedDiagram, null, 2);
};

type JSONObject = Record<string | number, unknown>;

const deleteAtPath = (root: unknown, path: (string | number)[]): boolean => {
    let parent: unknown = root;
    for (const part of path.slice(0, -1)) {
        if (typeof parent !== 'object' || parent === null) return false;
        parent = (parent as JSONObject)[part];
    }
    if (typeof parent !== 'object' || parent === null) return false;
    delete (parent as JSONObject)[path[path.length - 1]];
    return true;
};

/**
 * Older exports write null where the schema expects the key to be absent;
 * those nulls are dropped, every other problem is reported.
 */
const parseDiagram = (input: unknown): Diagram => {
    for (let attempt = 0; attempt < 50; attempt++) {
        const result = diagramSchema.safeParse(input);
        if (result.success) return result.data;

        const removableNulls = result.error.issues.filter(
            (issue): issue is ZodIssue & { code: 'invalid_type' } =>
                issue.code === 'invalid_type' && issue.received === 'null'
        );
        const removed = removableNulls.filter((issue) =>
            deleteAtPath(input, issue.path)
        );
        if (removed.length === 0) {
            throw new Error(
                `The file is not a valid diagram: ${formatZodError(result.error, input)}`
            );
        }
    }
    throw new Error('The file is not a valid diagram');
};

/**
 * Gives every element an id that nothing else in the file has. Files made by
 * hand or by a script may count each kind of element, or the fields of each
 * table, from 1. An id that is repeated within one kind gets replaced; what
 * refers to it means the first element.
 */
const withUniqueIds = (
    diagram: Diagram
): { diagram: Diagram; repeated: number } => {
    let repeated = 0;
    const used = new Set<string>();
    const claim = (id: string): string => {
        if (used.has(id)) {
            repeated++;
            return generateId();
        }
        used.add(id);
        return id;
    };
    const renew = <T extends { id: string }>(kind: string, items?: T[]) =>
        items?.map((item) => ({ ...item, id: claim(`${kind} ${item.id}`) }));

    const tableId = (id: string) => `table ${id}`;
    const fieldId = (table: string, id: string) => `${table} field ${id}`;

    return {
        diagram: {
            ...diagram,
            tables: diagram.tables?.map((table) => {
                const id = claim(tableId(table.id));
                return {
                    ...table,
                    id,
                    fields: renew(`${id} field`, table.fields) ?? [],
                    indexes:
                        renew(`${id} index`, table.indexes)?.map((index) => ({
                            ...index,
                            fieldIds: index.fieldIds.map((field) =>
                                fieldId(id, field)
                            ),
                        })) ?? [],
                    parentAreaId:
                        table.parentAreaId && `area ${table.parentAreaId}`,
                };
            }),
            relationships: renew('relationship', diagram.relationships)?.map(
                (relationship) => {
                    const sourceTableId = tableId(relationship.sourceTableId);
                    const targetTableId = tableId(relationship.targetTableId);
                    return {
                        ...relationship,
                        sourceTableId,
                        targetTableId,
                        sourceFieldId: fieldId(
                            sourceTableId,
                            relationship.sourceFieldId
                        ),
                        targetFieldId: fieldId(
                            targetTableId,
                            relationship.targetFieldId
                        ),
                    };
                }
            ),
            dependencies: renew('dependency', diagram.dependencies)?.map(
                (dependency) => ({
                    ...dependency,
                    tableId: tableId(dependency.tableId),
                    dependentTableId: tableId(dependency.dependentTableId),
                })
            ),
            areas: renew('area', diagram.areas),
            notes: renew('note', diagram.notes),
            customTypes: renew('type', diagram.customTypes),
        },
        repeated,
    };
};

/**
 * Drops references to objects the file does not contain, which would break
 * the canvas, and says what was dropped.
 */
const repairReferences = (diagram: Diagram): string[] => {
    const notices: string[] = [];
    const tables = new Map((diagram.tables ?? []).map((t) => [t.id, t]));
    const areas = new Set((diagram.areas ?? []).map((area) => area.id));
    const hasField = (tableId: string, fieldId: string) =>
        tables.get(tableId)?.fields.some((field) => field.id === fieldId) ??
        false;

    const relationships = diagram.relationships ?? [];
    diagram.relationships = relationships.filter(
        (rel) =>
            hasField(rel.sourceTableId, rel.sourceFieldId) &&
            hasField(rel.targetTableId, rel.targetFieldId)
    );
    const droppedRelationships =
        relationships.length - diagram.relationships.length;
    if (droppedRelationships > 0) {
        notices.push(
            `${droppedRelationships} relationship(s) pointed to missing tables or fields and were removed`
        );
    }

    const dependencies = diagram.dependencies ?? [];
    diagram.dependencies = dependencies.filter(
        (dependency) =>
            tables.has(dependency.tableId) &&
            tables.has(dependency.dependentTableId)
    );
    const droppedDependencies =
        dependencies.length - diagram.dependencies.length;
    if (droppedDependencies > 0) {
        notices.push(
            `${droppedDependencies} view dependenc${droppedDependencies === 1 ? 'y' : 'ies'} pointed to missing tables and were removed`
        );
    }

    let droppedIndexFields = 0;
    let droppedAreas = 0;
    tables.forEach((table) => {
        const fieldIds = new Set(table.fields.map((field) => field.id));
        table.indexes = table.indexes.flatMap((index) => {
            const kept = index.fieldIds.filter((id) => fieldIds.has(id));
            droppedIndexFields += index.fieldIds.length - kept.length;
            // An index without columns yet is not a broken one
            const isEmptied = kept.length === 0 && index.fieldIds.length > 0;
            return isEmptied ? [] : [{ ...index, fieldIds: kept }];
        });
        if (table.parentAreaId && !areas.has(table.parentAreaId)) {
            table.parentAreaId = null;
            droppedAreas++;
        }
    });
    if (droppedIndexFields > 0) {
        notices.push(
            `${droppedIndexFields} index column(s) pointed to missing fields and were removed`
        );
    }
    if (droppedAreas > 0) {
        notices.push(
            `${droppedAreas} table(s) belonged to a missing area and were taken out of it`
        );
    }
    return notices;
};

/**
 * Reads a diagram JSON file, also one in the older format. Ids are
 * regenerated; `notices` lists what had to be repaired.
 */
export const diagramFromJSONInputWithNotices = (
    json: string
): { diagram: Diagram; notices: string[] } => {
    const loaded = parseJSONWithPosition(json);
    if (
        typeof loaded !== 'object' ||
        loaded === null ||
        Array.isArray(loaded)
    ) {
        throw new Error('The file is not a valid diagram: expected an object');
    }

    const { diagram, repeated } = withUniqueIds(
        parseDiagram({
            ...loaded,
            createdAt: new Date(),
            updatedAt: new Date(),
        })
    );
    const notices = repairReferences(diagram);
    if (repeated > 0) {
        notices.push(
            `${repeated} id(s) were used more than once and were replaced`
        );
    }

    return { diagram: cloneDiagramWithIds(diagram), notices };
};

export const diagramFromJSONInput = (json: string): Diagram =>
    diagramFromJSONInputWithNotices(json).diagram;
