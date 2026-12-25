import equal from 'fast-deep-equal';
import type { DBCheckConstraint } from '@/lib/domain/db-check-constraint';
import {
    renameCustomType,
    type DBCustomType,
} from '@/lib/domain/db-custom-type';
import type { DBField } from '@/lib/domain/db-field';
import type { DBIndex } from '@/lib/domain/db-index';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import { compareTables, type DBTable } from '@/lib/domain/db-table';
import type { Diagram } from '@/lib/domain/diagram';
import {
    groupReferenceRows,
    prepareForDBML,
} from '@/lib/dbml/dbml-export/dbml-writer';

interface ApplyDBMLChangesParams {
    sourceDiagram: Diagram;
    /** What the text of the source describes, before the edit */
    baseDiagram: Diagram;
    /** What the edited text describes */
    targetDiagram: Diagram;
    /** Elements of the target whose names are not in the text */
    generatedNames?: ReadonlySet<string>;
}

/** An element of the diagram, what was written of it and how that reads */
interface Original<T> {
    source: T;
    written: T;
    base: T;
}

/** Elements of the edited text that were in the diagram before */
type Pairs<T> = Map<T, Original<T>>;

/** Ids of what was read from a text to those in the diagram */
type SourceIds = Map<string, string>;

const findOriginals = <T extends { id: string }>(
    source: T[],
    written: T[],
    base: T[]
): Original<T>[] => {
    if (written.length !== base.length) {
        throw new Error(
            'This diagram cannot be edited as DBML, because its text does not show all of it'
        );
    }
    const sourceById = new Map(source.map((element) => [element.id, element]));
    return written.map((element, index) => ({
        source: sourceById.get(element.id)!,
        written: element,
        base: base[index],
    }));
};

// Finding out what is what: a text has no ids

const pairByKey = <T>(
    pairs: Pairs<T>,
    targets: T[],
    originals: Original<T>[],
    keyOf: (element: T) => string
): void => {
    const paired = new Set(pairs.values());
    const waiting = new Map<string, Original<T>[]>();
    originals.forEach((original) => {
        if (paired.has(original)) return;
        const key = keyOf(original.base);
        const others = waiting.get(key);
        if (others) others.push(original);
        else waiting.set(key, [original]);
    });
    targets.forEach((target) => {
        const original = !pairs.has(target)
            ? waiting.get(keyOf(target))?.shift()
            : undefined;
        if (original) pairs.set(target, original);
    });
};

/**
 * Renaming looks like one element removed and another added. What stands
 * between the same neighbours, in the same number, is the same under a new
 * name, as long as it is similar.
 */
const pairByPlace = <T>(
    pairs: Pairs<T>,
    targets: T[],
    originals: Original<T>[],
    isSimilar: (target: T, base: T) => boolean
): void => {
    const places = new Map(originals.map((original, i) => [original, i]));
    const paired = new Set(pairs.values());
    let previous = -1;
    let unpaired: T[] = [];
    const closeGap = (next: number) => {
        const gap = originals
            .slice(previous + 1, next)
            .filter((original) => !paired.has(original));
        if (gap.length === unpaired.length) {
            unpaired.forEach((target, i) => {
                if (!isSimilar(target, gap[i].base)) return;
                pairs.set(target, gap[i]);
                paired.add(gap[i]);
            });
        }
        previous = next;
        unpaired = [];
    };
    targets.forEach((target) => {
        const original = pairs.get(target);
        if (original) closeGap(places.get(original)!);
        else unpaired.push(target);
    });
    closeGap(originals.length);
};

// Merging

const isChanged = <T>(base: T, target: T, key: keyof T): boolean =>
    !equal(base[key] ?? null, target[key] ?? null);

const takeOver = <T extends object>(
    source: T,
    target: T,
    keys: readonly (keyof T)[]
): T => {
    const result = { ...source };
    keys.forEach((key) => {
        if (target[key] === undefined) delete (result as Partial<T>)[key];
        else result[key] = target[key];
    });
    return result;
};

/** The source with those of the listed properties that the edit changed */
const applyEdit = <T extends object>(
    { source, base }: Pick<Original<T>, 'source' | 'base'>,
    target: T,
    keys: readonly (keyof T)[]
): T =>
    takeOver(
        source,
        target,
        keys.filter((key) => isChanged(base, target, key))
    );

/**
 * The elements in the order of the text. What the text could not show stays
 * behind the element it followed.
 */
const mergeList = <T extends { id: string }>({
    source,
    originals,
    targets,
    pairs,
    merge,
    create = (target) => target,
}: {
    source: T[];
    originals: Original<T>[];
    targets: T[];
    pairs: Pairs<T>;
    merge: (original: Original<T>, target: T) => T;
    create?: (target: T) => T;
}): T[] => {
    const merged = targets.map((target) => {
        const original = pairs.get(target);
        return original ? merge(original, target) : create(target);
    });

    const written = new Set(originals.map((original) => original.source.id));
    const remaining = new Set(merged.map(({ id }) => id));
    const unwritten = new Map<string | undefined, T[]>();
    let previous: string | undefined;
    source.forEach((element) => {
        if (remaining.has(element.id)) {
            previous = element.id;
        } else if (!written.has(element.id)) {
            unwritten.set(previous, [
                ...(unwritten.get(previous) ?? []),
                element,
            ]);
        }
    });
    return [
        ...(unwritten.get(undefined) ?? []),
        ...merged.flatMap((element) => [
            element,
            ...(unwritten.get(element.id) ?? []),
        ]),
    ];
};

// Columns, indexes and checks

const TYPE_KEYS = [
    'type',
    'characterMaximumLength',
    'precision',
    'scale',
    'isArray',
] as const;

const hasSameType = (a: DBField, b: DBField): boolean =>
    !TYPE_KEYS.some((key) => isChanged(a, b, key));

const findOriginalFields = ({ source, written, base }: Original<DBTable>) =>
    findOriginals(source.fields, written.fields, base.fields);

const mergeFields = (
    original: Original<DBTable>,
    target: DBTable,
    sourceIds: SourceIds
): DBField[] => {
    const originals = findOriginalFields(original);
    const pairs: Pairs<DBField> = new Map();
    pairByKey(pairs, target.fields, originals, ({ name }) => name);
    pairByPlace(pairs, target.fields, originals, hasSameType);
    pairs.forEach(({ source }, field) => sourceIds.set(field.id, source.id));

    return mergeList({
        source: original.source.fields,
        originals,
        targets: target.fields,
        pairs,
        merge: (original, field) => {
            const result = applyEdit(original, field, [
                'name',
                'primaryKey',
                'unique',
                'nullable',
                'increment',
                'default',
                'comments',
            ]);
            // The size of one type means nothing for another
            return hasSameType(original.base, field)
                ? result
                : takeOver(result, field, TYPE_KEYS);
        },
    });
};

const isKey = ({ isPrimaryKey }: DBIndex): boolean => !!isPrimaryKey;
const isNoKey = (index: DBIndex): boolean => !isKey(index);

const mergeIndexes = (
    { source, written, base }: Original<DBTable>,
    target: DBTable,
    fields: DBField[],
    sourceIds: SourceIds,
    generatedNames: ReadonlySet<string>
): DBIndex[] => {
    const columnsOf = ({ fieldIds }: DBIndex) =>
        fieldIds.map((id) => sourceIds.get(id) ?? id);
    const withColumns = (
        index: DBIndex,
        targetIndex: DBIndex,
        was?: DBIndex
    ) =>
        was && equal(columnsOf(was), columnsOf(targetIndex))
            ? index
            : { ...index, fieldIds: columnsOf(targetIndex) };

    const targets = target.indexes.filter(isNoKey);
    const originals = findOriginals(
        source.indexes,
        written.indexes.filter(isNoKey),
        base.indexes.filter(isNoKey)
    );
    const pairs: Pairs<DBIndex> = new Map();
    [
        ({ name }: DBIndex) => name,
        (index: DBIndex) =>
            [index.unique, index.type, ...columnsOf(index)].join(),
        (index: DBIndex) => columnsOf(index).join(),
    ].forEach((keyOf) => pairByKey(pairs, targets, originals, keyOf));

    const fieldIds = new Set(fields.map(({ id }) => id));
    const others = mergeList({
        source: source.indexes.filter(
            (index) =>
                isNoKey(index) && index.fieldIds.every((id) => fieldIds.has(id))
        ),
        originals,
        targets,
        pairs,
        merge: (original, index) =>
            withColumns(
                applyEdit(original, index, [
                    ...(generatedNames.has(index.id) ? [] : ['name' as const]),
                    'unique',
                    'type',
                    'comments',
                ]),
                index,
                original.base
            ),
        create: (index) => withColumns(index, index),
    });

    const key = target.indexes.find(isKey);
    if (!key) return others;
    const baseKey = base.indexes.find(isKey);
    const sourceKey = source.indexes.find(isKey);
    return [
        sourceKey
            ? {
                  ...withColumns(sourceKey, key, baseKey),
                  // The text shows the name of a key only in some places
                  ...(key.name && key.name !== baseKey?.name
                      ? { name: key.name }
                      : {}),
              }
            : withColumns(key, key),
        ...others,
    ];
};

const mergeChecks = (
    { source, written, base }: Original<DBTable>,
    target: DBTable
): DBCheckConstraint[] => {
    const targets = target.checkConstraints ?? [];
    const originals = findOriginals(
        source.checkConstraints ?? [],
        written.checkConstraints ?? [],
        base.checkConstraints ?? []
    );
    const pairs: Pairs<DBCheckConstraint> = new Map();
    pairByKey(pairs, targets, originals, ({ expression }) => expression);
    pairByPlace(pairs, targets, originals, () => true);
    return mergeList({
        source: source.checkConstraints ?? [],
        originals,
        targets,
        pairs,
        merge: (original, check) => applyEdit(original, check, ['expression']),
    });
};

// Tables

const pathOf = ({ schema, name }: { schema?: string | null; name: string }) =>
    `${schema ?? ''}\u0000${name}`;

/** Share of the columns of two tables that they have in common, 0 to 1 */
const getSimilarity = (a: DBTable, b: DBTable): number => {
    const names = new Set(a.fields.map(({ name }) => name));
    const shared = b.fields.filter(({ name }) => names.has(name)).length;
    return shared / (a.fields.length + b.fields.length - shared);
};

const MIN_SIMILARITY = 0.5;

/** Renamed and moved: the best match, unless another one fits as well */
const pairBySimilarity = (
    pairs: Pairs<DBTable>,
    targets: DBTable[],
    originals: Original<DBTable>[]
): void => {
    const paired = new Set(pairs.values());
    const removed = originals.filter((original) => !paired.has(original));
    const added = targets.filter((target) => !pairs.has(target));
    const findBest = <T>(
        candidates: T[],
        similarityOf: (candidate: T) => number
    ): T | undefined => {
        const [first, second] = candidates
            .map((candidate) => ({
                candidate,
                similarity: similarityOf(candidate),
            }))
            .filter(({ similarity }) => similarity >= MIN_SIMILARITY)
            .sort((a, b) => b.similarity - a.similarity);
        return first && first.similarity > (second?.similarity ?? 0)
            ? first.candidate
            : undefined;
    };
    added.forEach((target) => {
        const original = findBest(removed, ({ base }) =>
            getSimilarity(target, base)
        );
        if (
            original &&
            findBest(added, (other) => getSimilarity(other, original.base)) ===
                target
        ) {
            pairs.set(target, original);
        }
    });
};

const mergeTables = (
    source: DBTable[],
    written: DBTable[],
    base: DBTable[],
    targets: DBTable[],
    sourceIds: SourceIds,
    generatedNames: ReadonlySet<string>
): DBTable[] => {
    const inOrder = [...source].sort(compareTables);
    const originals = findOriginals(inOrder, written, base);
    // Of removed tables too, because their relationships go with them
    originals.flatMap(findOriginalFields).forEach((field) => {
        sourceIds.set(field.base.id, field.source.id);
    });

    const pairs: Pairs<DBTable> = new Map();
    pairByKey(pairs, targets, originals, pathOf);
    pairByPlace(
        pairs,
        targets,
        originals,
        (table, other) => getSimilarity(table, other) >= MIN_SIMILARITY
    );
    pairBySimilarity(pairs, targets, originals);
    pairs.forEach(({ source }, table) => sourceIds.set(table.id, source.id));

    const tables = mergeList({
        source: inOrder,
        originals,
        targets,
        pairs,
        merge: (original, target) => {
            const fields = mergeFields(original, target, sourceIds);
            const checkConstraints = mergeChecks(original, target);
            return {
                ...applyEdit(original, target, [
                    'name',
                    'schema',
                    'color',
                    'comments',
                ]),
                fields,
                indexes: mergeIndexes(
                    original,
                    target,
                    fields,
                    sourceIds,
                    generatedNames
                ),
                ...(checkConstraints.length > 0 ||
                original.source.checkConstraints
                    ? { checkConstraints }
                    : {}),
            };
        },
    });

    // The list of tables follows the text when that was rearranged
    const places = new Map(inOrder.map(({ id }, place) => [id, place]));
    const isInOrder = tables.every(
        ({ id }, i) =>
            places.has(id) &&
            (i === 0 || places.get(id)! > places.get(tables[i - 1].id)!)
    );
    return isInOrder
        ? tables
        : tables.map((table, order) => ({ ...table, order }));
};

// Enums

const pairEnums = (
    originals: Original<DBCustomType>[],
    targets: DBCustomType[]
) => {
    const pairs: Pairs<DBCustomType> = new Map();
    pairByKey(pairs, targets, originals, pathOf);
    pairByKey(pairs, targets, originals, ({ values }) =>
        JSON.stringify(values)
    );
    return pairs;
};

const mergeEnums = (
    source: DBCustomType[],
    originals: Original<DBCustomType>[],
    targets: DBCustomType[],
    pairs: Pairs<DBCustomType>
): DBCustomType[] => {
    let lastOrder = Math.max(-1, ...source.map(({ order }) => order ?? -1));
    return mergeList({
        source,
        originals,
        targets,
        pairs,
        merge: (original, target) =>
            applyEdit(original, target, ['schema', 'name', 'values']),
        create: (target) => ({ ...target, order: ++lastOrder }),
    });
};

// Relationships

interface Reference {
    rows: DBRelationship[];
    /** The same for a reference in the opposite direction */
    key: string;
    isForward: boolean;
}

const getReferences = (
    relationships: DBRelationship[],
    idOf: (id: string) => string = (id) => id
): Reference[] =>
    groupReferenceRows(relationships).map((rows) => {
        const pairs = rows.map((row) => [
            idOf(row.sourceFieldId),
            idOf(row.targetFieldId),
        ]);
        const write = (from: 0 | 1) =>
            pairs
                .map((pair) => `${pair[from]}>${pair[1 - from]}`)
                .sort()
                .join();
        const [forward, backward] = [write(0), write(1)];
        const isForward = forward <= backward;
        return { rows, key: isForward ? forward : backward, isForward };
    });

const reverse = (row: DBRelationship): DBRelationship => ({
    ...row,
    sourceCardinality: row.targetCardinality,
    targetCardinality: row.sourceCardinality,
});

const mergeRelationships = ({
    source,
    written,
    base,
    targets,
    tables,
    sourceIds,
    generatedNames,
}: {
    source: DBRelationship[];
    written: DBRelationship[];
    base: DBRelationship[];
    targets: DBRelationship[];
    tables: DBTable[];
    sourceIds: SourceIds;
    generatedNames: ReadonlySet<string>;
}): DBRelationship[] => {
    const idOf = (id: string) => sourceIds.get(id) ?? id;
    const byKey = (references: Reference[]) =>
        new Map(references.map((reference) => [reference.key, reference]));
    const baseByKey = byKey(getReferences(base, idOf));
    const targetReferences = getReferences(targets, idOf);
    const targetByKey = byKey(targetReferences);

    const merged = new Map<string, DBRelationship>();
    const known = new Set<string>();
    getReferences(written).forEach(({ rows, key, isForward }) => {
        const before = baseByKey.get(key);
        const after = targetByKey.get(key);
        // The text shows only the first reference between two columns
        const isRepeated = known.has(key);
        known.add(key);
        if (!before) rows.forEach((row) => merged.set(row.id, row));
        if (!before || !after) return;
        const [baseRow, targetRow] = [before, after].map((reference) =>
            reference.isForward === isForward
                ? reference.rows[0]
                : reverse(reference.rows[0])
        );
        rows.forEach((row) =>
            merged.set(
                row.id,
                isRepeated
                    ? row
                    : applyEdit({ source: row, base: baseRow }, targetRow, [
                          ...(generatedNames.has(after.rows[0].id)
                              ? []
                              : ['name' as const]),
                          'sourceCardinality',
                          'targetCardinality',
                          'onDelete',
                          'onUpdate',
                      ])
            )
        );
    });

    const tableByField = new Map(
        tables.flatMap((table) =>
            table.fields.map((field) => [field.id, table] as const)
        )
    );
    const writtenIds = new Set(written.map(({ id }) => id));
    const kept = source
        .flatMap(
            (row) => merged.get(row.id) ?? (writtenIds.has(row.id) ? [] : [row])
        )
        .filter(
            (row) =>
                tableByField.has(row.sourceFieldId) &&
                tableByField.has(row.targetFieldId)
        );

    // Rows with the same name between two tables would become one key
    const nameKey = (row: DBRelationship) =>
        [row.name, row.sourceTableId, row.targetTableId].join('\u0000');
    const usedNames = new Set(kept.map(nameKey));
    const added = targetReferences
        .filter(({ key }) => !known.has(key))
        .flatMap(({ rows }) => {
            const result = rows.map((row) => ({
                ...row,
                sourceTableId: idOf(row.sourceTableId),
                targetTableId: idOf(row.targetTableId),
                sourceFieldId: idOf(row.sourceFieldId),
                targetFieldId: idOf(row.targetFieldId),
            }));
            let [{ name }] = result;
            for (
                let n = 2;
                usedNames.has(nameKey({ ...result[0], name }));
                n++
            ) {
                name = `${rows[0].name}_${n}`;
            }
            usedNames.add(nameKey({ ...result[0], name }));
            return result.map((row) => ({ ...row, name }));
        });

    const schemaOf = (fieldId: string) => tableByField.get(fieldId)?.schema;
    return [...kept, ...added].map((row) => ({
        ...row,
        ...(row.sourceSchema
            ? { sourceSchema: schemaOf(row.sourceFieldId) }
            : {}),
        ...(row.targetSchema
            ? { targetSchema: schemaOf(row.targetFieldId) }
            : {}),
    }));
};

/**
 * Changes in the diagram what was changed in its text, and nothing else. So
 * everything that DBML cannot express stays, like the layout, views,
 * collations or the exact text of a default.
 */
export const applyDBMLChanges = ({
    sourceDiagram,
    baseDiagram,
    targetDiagram,
    generatedNames = new Set(),
}: ApplyDBMLChangesParams): Diagram => {
    const written = prepareForDBML(sourceDiagram);
    const sourceTypes = sourceDiagram.customTypes ?? [];
    const targetTypes = targetDiagram.customTypes ?? [];
    const enums = findOriginals(
        sourceTypes,
        written.customTypes ?? [],
        baseDiagram.customTypes ?? []
    );
    const enumPairs = pairEnums(enums, targetTypes);
    // Views and composite types can use a renamed enum as well
    const source = [...enumPairs].reduce(
        (diagram, [{ name }, original]) =>
            name === original.base.name
                ? diagram
                : renameCustomType(diagram, original.source.id, name),
        { tables: sourceDiagram.tables ?? [], customTypes: sourceTypes }
    );

    const sourceIds: SourceIds = new Map();
    const tables = mergeTables(
        source.tables,
        written.tables ?? [],
        baseDiagram.tables ?? [],
        targetDiagram.tables ?? [],
        sourceIds,
        generatedNames
    );
    const tableIds = new Set(tables.map(({ id }) => id));
    return {
        ...sourceDiagram,
        tables,
        customTypes: mergeEnums(
            source.customTypes,
            enums,
            targetTypes,
            enumPairs
        ),
        relationships: mergeRelationships({
            source: sourceDiagram.relationships ?? [],
            written: written.relationships ?? [],
            base: baseDiagram.relationships ?? [],
            targets: targetDiagram.relationships ?? [],
            tables,
            sourceIds,
            generatedNames,
        }),
        dependencies: (sourceDiagram.dependencies ?? []).filter(
            ({ tableId, dependentTableId }) =>
                tableIds.has(tableId) && tableIds.has(dependentTableId)
        ),
    };
};
