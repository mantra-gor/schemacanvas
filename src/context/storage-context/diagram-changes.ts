import type { Diagram } from '@/lib/domain/diagram';

export const diagramCollectionNames = [
    'tables',
    'relationships',
    'dependencies',
    'areas',
    'customTypes',
    'notes',
] as const;

export type DiagramCollectionName = (typeof diagramCollectionNames)[number];

export interface DiagramEntity {
    id: string;
}

export type DiagramAttributes = Partial<
    Pick<Diagram, 'name' | 'databaseType' | 'databaseEdition' | 'updatedAt'>
>;

/** A set of writes to one diagram that must be stored all together. */
export interface DiagramChanges {
    attributes: DiagramAttributes;
    put: Partial<Record<DiagramCollectionName, DiagramEntity[]>>;
    remove: Partial<Record<DiagramCollectionName, string[]>>;
}

/** Combines two sets of changes; `newer` wins where both touch an entity. */
export const mergeDiagramChanges = (
    older: DiagramChanges | undefined,
    newer: DiagramChanges
): DiagramChanges => {
    if (!older) {
        return newer;
    }

    const merged: DiagramChanges = {
        attributes: { ...older.attributes, ...newer.attributes },
        put: {},
        remove: {},
    };

    for (const name of diagramCollectionNames) {
        const put = new Map(
            (older.put[name] ?? []).map((item) => [item.id, item])
        );
        const remove = new Set(older.remove[name]);

        for (const id of newer.remove[name] ?? []) {
            put.delete(id);
            remove.add(id);
        }
        for (const item of newer.put[name] ?? []) {
            put.set(item.id, item);
            remove.delete(item.id);
        }

        if (put.size > 0) {
            merged.put[name] = [...put.values()];
        }
        if (remove.size > 0) {
            merged.remove[name] = [...remove];
        }
    }

    return merged;
};

/** Returns the diagram as it will be once `changes` are stored. */
export const applyDiagramChanges = (
    diagram: Diagram,
    changes: DiagramChanges
): Diagram => {
    const result = { ...diagram, ...changes.attributes } as Diagram &
        Partial<Record<DiagramCollectionName, DiagramEntity[]>>;

    for (const name of diagramCollectionNames) {
        const items: DiagramEntity[] | undefined = diagram[name];
        if (!items) {
            // This collection was not requested by the reader.
            continue;
        }

        const remove = new Set(changes.remove[name]);
        const put = new Map(
            (changes.put[name] ?? []).map((item) => [item.id, item])
        );
        const kept = items
            .filter((item) => !remove.has(item.id))
            .map((item) => {
                const replacement = put.get(item.id) ?? item;
                put.delete(item.id);
                return replacement;
            });

        Object.assign(result, { [name]: [...kept, ...put.values()] });
    }

    return result;
};
