import type { DBDependency } from '@/lib/domain/db-dependency';
import type { DBField } from '@/lib/domain/db-field';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import { TABLE_MINIMIZED_FIELDS } from '@/lib/domain/db-table';

export interface TableEdgeCounts {
    /** fieldId -> number of relationships starting at that field */
    source: Record<string, number>;
    /** fieldId -> number of relationships ending at that field */
    target: Record<string, number>;
    /** Number of dependency edges ending at this table. */
    dependencyTargets: number;
}

export const EMPTY_EDGE_COUNTS: TableEdgeCounts = {
    source: {},
    target: {},
    dependencyTargets: 0,
};

/** Fields shown when the table is collapsed: keys and related columns first. */
export const getCollapsedVisibleFields = (
    fields: DBField[],
    relatedFieldIds: ReadonlySet<string>
): DBField[] => {
    if (fields.length <= TABLE_MINIMIZED_FIELDS) {
        return fields;
    }

    const mustShow = fields.filter(
        (field) => relatedFieldIds.has(field.id) || field.primaryKey
    );
    const visible = new Set(mustShow.slice(0, TABLE_MINIMIZED_FIELDS));
    for (const field of fields) {
        if (visible.size >= TABLE_MINIMIZED_FIELDS) break;
        visible.add(field);
    }
    return fields.filter((field) => visible.has(field));
};

/** Rows with the same name between the same tables form one foreign key. */
export const getForeignKeyGroupKey = (relationship: DBRelationship) => {
    const name = relationship.name.trim();
    return name
        ? `${name}|${relationship.sourceTableId}|${relationship.targetTableId}`
        : relationship.id;
};

/** A foreign key with several columns counts as one relationship. */
export const countRelationships = (relationships: DBRelationship[]): number =>
    new Set(relationships.map(getForeignKeyGroupKey)).size;

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export interface EdgeLayout {
    /** Per table: how many edges start and end at each column. */
    countsByTable: Map<string, TableEdgeCounts>;
    foreignKeyFieldsByTable: Map<string, string[]>;
    /** relationship id -> target handle index on its target field */
    targetHandleIndex: Map<string, number>;
    /** dependency id -> target handle index on its table */
    dependencyHandleIndex: Map<string, number>;
    /**
     * Edge id -> position among the edges between the same two tables. The
     * columns of a composite foreign key share one position, so they are
     * drawn as one bundle.
     */
    pairIndex: Map<string, number>;
    groupKeyById: Map<string, string>;
}

export const computeEdgeLayout = (
    relationships: DBRelationship[],
    dependencies: DBDependency[]
): EdgeLayout => {
    const countsByTable = new Map<string, TableEdgeCounts>();
    const foreignKeyFieldsByTable = new Map<string, string[]>();
    const targetHandleIndex = new Map<string, number>();
    const dependencyHandleIndex = new Map<string, number>();
    const pairIndex = new Map<string, number>();
    const groupKeyById = new Map<string, string>();

    const countsOf = (tableId: string) => {
        let counts = countsByTable.get(tableId);
        if (!counts) {
            counts = { source: {}, target: {}, dependencyTargets: 0 };
            countsByTable.set(tableId, counts);
        }
        return counts;
    };

    const pairGroups = new Map<string, Map<string, number>>();

    for (const rel of relationships) {
        const sourceCounts = countsOf(rel.sourceTableId);
        sourceCounts.source[rel.sourceFieldId] =
            (sourceCounts.source[rel.sourceFieldId] ?? 0) + 1;
        const targetCounts = countsOf(rel.targetTableId);
        const index = targetCounts.target[rel.targetFieldId] ?? 0;
        targetCounts.target[rel.targetFieldId] = index + 1;
        targetHandleIndex.set(rel.id, index);

        // The many side holds the key; with equal cardinalities the target.
        const fkOnSource =
            rel.sourceCardinality === 'many' && rel.targetCardinality === 'one';
        const fkTable = fkOnSource ? rel.sourceTableId : rel.targetTableId;
        const fkField = fkOnSource ? rel.sourceFieldId : rel.targetFieldId;
        const fkFields = foreignKeyFieldsByTable.get(fkTable);
        if (fkFields) {
            if (!fkFields.includes(fkField)) fkFields.push(fkField);
        } else {
            foreignKeyFieldsByTable.set(fkTable, [fkField]);
        }

        const groupKey = getForeignKeyGroupKey(rel);
        groupKeyById.set(rel.id, groupKey);
        const pair = pairKey(rel.sourceTableId, rel.targetTableId);
        let groups = pairGroups.get(pair);
        if (!groups) {
            groups = new Map();
            pairGroups.set(pair, groups);
        }
        let position = groups.get(groupKey);
        if (position === undefined) {
            position = groups.size;
            groups.set(groupKey, position);
        }
        pairIndex.set(rel.id, position);
    }

    const dependencyPairs = new Map<string, number>();
    for (const dep of dependencies) {
        const counts = countsOf(dep.tableId);
        dependencyHandleIndex.set(dep.id, counts.dependencyTargets);
        counts.dependencyTargets += 1;
        const pair = pairKey(dep.tableId, dep.dependentTableId);
        const position = dependencyPairs.get(pair) ?? 0;
        dependencyPairs.set(pair, position + 1);
        pairIndex.set(dep.id, position);
    }

    return {
        countsByTable,
        foreignKeyFieldsByTable,
        targetHandleIndex,
        dependencyHandleIndex,
        pairIndex,
        groupKeyById,
    };
};

/** How round the corners of a line are. */
export const EDGE_CORNER = 10;
/** Distance between the lines that connect the same two tables. */
export const EDGE_SPACING = 14;

/** Where a node begins and ends: left and right, or top and bottom. */
export interface NodeRange {
    start: number;
    end: number;
}

const SIDES = ['end', 'start'] as const;

/**
 * The two sides that face each other: the pair with the shortest distance.
 * Tables of the same width on top of each other are connected on the right.
 */
export const chooseEdgeSides = (
    source: NodeRange,
    target: NodeRange
): { source: keyof NodeRange; target: keyof NodeRange } => {
    let best: ReturnType<typeof chooseEdgeSides> = {
        source: 'end',
        target: 'end',
    };
    let shortest = Infinity;
    for (const sourceSide of SIDES) {
        for (const targetSide of SIDES) {
            const distance = Math.abs(source[sourceSide] - target[targetSide]);
            if (distance < shortest) {
                shortest = distance;
                best = { source: sourceSide, target: targetSide };
            }
        }
    }
    return best;
};
