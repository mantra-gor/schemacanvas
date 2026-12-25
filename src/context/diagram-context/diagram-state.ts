import equal from 'fast-deep-equal';
import type { Diagram } from '@/lib/domain/diagram';
import type { DBTable } from '@/lib/domain/db-table';
import type { DiagramEvent } from './diagram-context';
import type {
    DiagramAttributes,
    DiagramChanges,
    DiagramCollectionName,
    DiagramEntity,
} from '../storage-context/diagram-changes';
import { diagramCollectionNames } from '../storage-context/diagram-changes';
import { withoutEarlierColor } from '@/lib/colors';

/** A diagram whose collections are always present. */
export type DiagramState = Diagram &
    Required<Pick<Diagram, DiagramCollectionName>>;

interface PositionedEntity {
    index: number;
    item: DiagramEntity;
}

interface EntityUpdate {
    id: string;
    /** Only the keys that changed. */
    before: object;
    after: object;
}

interface CollectionPatch {
    added: PositionedEntity[];
    removed: PositionedEntity[];
    updated: EntityUpdate[];
}

/** Everything that differs between two versions of a diagram; reversible. */
export interface DiagramPatch {
    attributes?: { before: DiagramAttributes; after: DiagramAttributes };
    collections: Partial<Record<DiagramCollectionName, CollectionPatch>>;
}

export type PatchDirection = 'undo' | 'redo';

const attributeNames = ['name', 'databaseType', 'databaseEdition'] as const;

/** The same array when there is nothing to change. */
const withCurrentColors = <T extends { color: string }>(items: T[] = []) =>
    items.some(({ color }) => withoutEarlierColor(color) !== color)
        ? items.map((item) => ({
              ...item,
              color: withoutEarlierColor(item.color),
          }))
        : items;

export const toDiagramState = (diagram: Diagram): DiagramState => ({
    ...diagram,
    tables: withCurrentColors(diagram.tables),
    relationships: diagram.relationships ?? [],
    dependencies: diagram.dependencies ?? [],
    areas: withCurrentColors(diagram.areas),
    customTypes: diagram.customTypes ?? [],
    notes: withCurrentColors(diagram.notes),
});

const diffKeys = (prev: object, next: object): Omit<EntityUpdate, 'id'> => {
    const before: Record<string, unknown> = {};
    const after: Record<string, unknown> = {};
    const prevValues = prev as Record<string, unknown>;
    const nextValues = next as Record<string, unknown>;

    for (const key of new Set([...Object.keys(prev), ...Object.keys(next)])) {
        if (!equal(prevValues[key], nextValues[key])) {
            before[key] = prevValues[key];
            after[key] = nextValues[key];
        }
    }

    return { before, after };
};

const diffCollection = (
    prev: readonly DiagramEntity[],
    next: readonly DiagramEntity[]
): CollectionPatch | null => {
    if (prev === next) {
        return null;
    }

    const prevById = new Map(prev.map((item) => [item.id, item]));
    const nextIds = new Set(next.map((item) => item.id));
    const patch: CollectionPatch = {
        added: [],
        removed: [],
        updated: [],
    };

    prev.forEach((item, index) => {
        if (!nextIds.has(item.id)) {
            patch.removed.push({ index, item });
        }
    });

    next.forEach((item, index) => {
        const prevItem = prevById.get(item.id);
        if (!prevItem) {
            patch.added.push({ index, item });
        } else if (prevItem !== item) {
            const { before, after } = diffKeys(prevItem, item);
            if (Object.keys(after).length > 0) {
                patch.updated.push({ id: item.id, before, after });
            }
        }
    });

    return patch.added.length + patch.removed.length + patch.updated.length > 0
        ? patch
        : null;
};

/** Returns null when both versions hold the same content. */
export const diffDiagram = (
    prev: DiagramState,
    next: DiagramState
): DiagramPatch | null => {
    const patch: DiagramPatch = { collections: {} };

    if (attributeNames.some((name) => prev[name] !== next[name])) {
        patch.attributes = diffKeys(
            {
                name: prev.name,
                databaseType: prev.databaseType,
                databaseEdition: prev.databaseEdition,
            },
            {
                name: next.name,
                databaseType: next.databaseType,
                databaseEdition: next.databaseEdition,
            }
        );
    }

    for (const name of diagramCollectionNames) {
        const collectionPatch = diffCollection(prev[name], next[name]);
        if (collectionPatch) {
            patch.collections[name] = collectionPatch;
        }
    }

    return patch.attributes || Object.keys(patch.collections).length > 0
        ? patch
        : null;
};

const patchCollection = (
    items: readonly DiagramEntity[],
    patch: CollectionPatch,
    direction: PatchDirection
): DiagramEntity[] => {
    const [toInsert, toRemove] =
        direction === 'undo'
            ? [patch.removed, patch.added]
            : [patch.added, patch.removed];
    const removedIds = new Set(toRemove.map(({ item }) => item.id));
    const updates = new Map(
        patch.updated.map((update) => [
            update.id,
            direction === 'undo' ? update.before : update.after,
        ])
    );

    const result = items
        .filter((item) => !removedIds.has(item.id))
        .map((item) => {
            const update = updates.get(item.id);
            return update ? { ...item, ...update } : item;
        });

    const existingIds = new Set(result.map((item) => item.id));
    for (const { index, item } of toInsert) {
        if (!existingIds.has(item.id)) {
            result.splice(index, 0, item);
        }
    }

    return result;
};

export const applyDiagramPatch = (
    state: DiagramState,
    patch: DiagramPatch,
    direction: PatchDirection
): DiagramState => {
    const next: DiagramState = { ...state };

    if (patch.attributes) {
        Object.assign(
            next,
            direction === 'undo'
                ? patch.attributes.before
                : patch.attributes.after
        );
    }

    for (const name of diagramCollectionNames) {
        const collectionPatch = patch.collections[name];
        if (collectionPatch) {
            Object.assign(next, {
                [name]: patchCollection(next[name], collectionPatch, direction),
            });
        }
    }

    return next;
};

/** What storage has to write to go from the previous version to `next`. */
export const patchToChanges = (
    patch: DiagramPatch,
    next: DiagramState
): DiagramChanges => {
    const changes: DiagramChanges = {
        attributes: { ...patch.attributes?.after, updatedAt: next.updatedAt },
        put: {},
        remove: {},
    };

    for (const name of diagramCollectionNames) {
        const collectionPatch = patch.collections[name];
        if (!collectionPatch) {
            continue;
        }

        const { added, removed, updated } = collectionPatch;
        const changedIds = new Set([
            ...added.map(({ item }) => item.id),
            ...updated.map(({ id }) => id),
        ]);

        if (changedIds.size > 0) {
            changes.put[name] = (next[name] as DiagramEntity[]).filter((item) =>
                changedIds.has(item.id)
            );
        }
        if (removed.length > 0) {
            changes.remove[name] = removed.map(({ item }) => item.id);
        }
    }

    return changes;
};

/** Events the canvas and the diagram filter need to follow a table change. */
export const patchToEvents = (
    patch: DiagramPatch,
    next: DiagramState
): DiagramEvent[] => {
    const tablesPatch = patch.collections.tables;
    if (!tablesPatch) {
        return [];
    }

    const events: DiagramEvent[] = [];

    if (tablesPatch.added.length > 0) {
        events.push({
            action: 'add_tables',
            data: {
                tables: tablesPatch.added.map(({ item }) => item as DBTable),
            },
        });
    }

    if (tablesPatch.removed.length > 0) {
        events.push({
            action: 'remove_tables',
            data: { tableIds: tablesPatch.removed.map(({ item }) => item.id) },
        });
    }

    for (const { id, before, after } of tablesPatch.updated) {
        const change = after as Partial<DBTable>;
        events.push({ action: 'update_table', data: { id, table: change } });

        const fieldsBefore = (before as Partial<DBTable>).fields;
        if (!change.fields || !fieldsBefore) {
            continue;
        }

        const fields =
            next.tables.find((table) => table.id === id)?.fields ?? [];
        const addedField = fields.find(
            (field) => !fieldsBefore.some((f) => f.id === field.id)
        );
        const removedField = fieldsBefore.find(
            (field) => !fields.some((f) => f.id === field.id)
        );

        if (addedField) {
            events.push({
                action: 'add_field',
                data: { tableId: id, field: addedField, fields },
            });
        } else if (removedField) {
            events.push({
                action: 'remove_field',
                data: { tableId: id, fieldId: removedField.id, fields },
            });
        }
    }

    return events;
};

const appendNew = <T extends DiagramEntity>(
    items: T[],
    added: readonly T[] | undefined
): T[] => {
    if (!added?.length) {
        return items;
    }

    const ids = new Set(items.map((item) => item.id));
    const newItems = added.filter((item) => {
        if (ids.has(item.id)) {
            return false;
        }
        ids.add(item.id);
        return true;
    });

    return newItems.length > 0 ? [...items, ...newItems] : items;
};

export const addElements = (
    state: DiagramState,
    elements: Partial<Pick<Diagram, DiagramCollectionName>>
): DiagramState => ({
    ...state,
    tables: appendNew(state.tables, elements.tables),
    relationships: appendNew(state.relationships, elements.relationships),
    dependencies: appendNew(state.dependencies, elements.dependencies),
    areas: appendNew(state.areas, elements.areas),
    customTypes: appendNew(state.customTypes, elements.customTypes),
    notes: appendNew(state.notes, elements.notes),
});

/**
 * Removes elements together with whatever cannot exist without them:
 * relationships and dependencies of removed tables, and the area reference of
 * tables that were inside a removed area.
 */
export const removeElements = (
    state: DiagramState,
    ids: Partial<Record<DiagramCollectionName, readonly string[]>>
): DiagramState => {
    const tableIds = new Set(ids.tables);
    const relationshipIds = new Set(ids.relationships);
    const dependencyIds = new Set(ids.dependencies);
    const areaIds = new Set(ids.areas);
    const customTypeIds = new Set(ids.customTypes);
    const noteIds = new Set(ids.notes);

    return {
        ...state,
        tables: state.tables
            .filter((table) => !tableIds.has(table.id))
            .map((table) =>
                table.parentAreaId && areaIds.has(table.parentAreaId)
                    ? { ...table, parentAreaId: null }
                    : table
            ),
        relationships: state.relationships.filter(
            (relationship) =>
                !relationshipIds.has(relationship.id) &&
                !tableIds.has(relationship.sourceTableId) &&
                !tableIds.has(relationship.targetTableId)
        ),
        dependencies: state.dependencies.filter(
            (dependency) =>
                !dependencyIds.has(dependency.id) &&
                !tableIds.has(dependency.tableId) &&
                !tableIds.has(dependency.dependentTableId)
        ),
        areas: state.areas.filter((area) => !areaIds.has(area.id)),
        customTypes: state.customTypes.filter(
            (customType) => !customTypeIds.has(customType.id)
        ),
        notes: state.notes.filter((note) => !noteIds.has(note.id)),
    };
};
