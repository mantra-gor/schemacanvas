import { DatabaseType } from '@/lib/domain/database-type';
import { areFieldTypesCompatible } from '@/lib/data/data-types/data-types';
import type { DBField } from '@/lib/domain/db-field';
import type {
    DBRelationship,
    RelationshipType,
} from '@/lib/domain/db-relationship';
import {
    determineCardinalities,
    determineRelationshipType,
} from '@/lib/domain/db-relationship';

export const databaseSupportsForeignKeys = (
    databaseType: DatabaseType
): boolean => databaseType !== DatabaseType.CLICKHOUSE;

/**
 * One relationship is stored per column pair. Rows that share a name between
 * the same two tables are the columns of a single composite foreign key.
 */
export const getForeignKeyMembers = (
    relationship: DBRelationship,
    relationships: DBRelationship[]
): DBRelationship[] => {
    const name = relationship.name.trim();
    if (!name) {
        return [relationship];
    }

    const members = relationships.filter(
        (candidate) =>
            candidate.name.trim() === name &&
            candidate.sourceTableId === relationship.sourceTableId &&
            candidate.targetTableId === relationship.targetTableId
    );

    return members.length > 0 ? members : [relationship];
};

/** The rows of each foreign key, in the order of the given list. */
export const groupByForeignKey = (
    relationships: DBRelationship[]
): DBRelationship[][] => {
    const groups = new Map<string, DBRelationship[]>();
    relationships.forEach((relationship) => {
        const { id, sourceTableId, targetTableId } = relationship;
        const name = relationship.name.trim();
        const key = name
            ? JSON.stringify([name, sourceTableId, targetTableId])
            : id;
        const group = groups.get(key);
        if (group) {
            group.push(relationship);
        } else {
            groups.set(key, [relationship]);
        }
    });
    return [...groups.values()];
};

/** The many side holds the foreign key; with one-to-one the target holds it. */
export const isForeignKeyOnSource = ({
    sourceCardinality,
    targetCardinality,
}: Pick<DBRelationship, 'sourceCardinality' | 'targetCardinality'>): boolean =>
    sourceCardinality === 'many' && targetCardinality === 'one';

const swapEndpoints = (
    relationship: DBRelationship
): Partial<DBRelationship> => ({
    sourceSchema: relationship.targetSchema,
    targetSchema: relationship.sourceSchema,
    sourceTableId: relationship.targetTableId,
    targetTableId: relationship.sourceTableId,
    sourceFieldId: relationship.targetFieldId,
    targetFieldId: relationship.sourceFieldId,
});

/** Attributes that change the cardinality without moving the foreign key. */
export const getCardinalityUpdate = (
    relationship: DBRelationship,
    type: RelationshipType
): Partial<DBRelationship> => ({
    ...(type === 'one_to_one' && isForeignKeyOnSource(relationship)
        ? swapEndpoints(relationship)
        : {}),
    ...determineCardinalities(type),
});

/** Attributes that move the foreign key to the other table. */
export const getSwitchTablesUpdate = (
    relationship: DBRelationship
): Partial<DBRelationship> =>
    isForeignKeyOnSource(relationship)
        ? determineCardinalities('one_to_many')
        : swapEndpoints(relationship);

export const supportsReferentialActions = (
    relationship: Pick<
        DBRelationship,
        'sourceCardinality' | 'targetCardinality'
    >,
    databaseType: DatabaseType
): boolean =>
    databaseSupportsForeignKeys(databaseType) &&
    determineRelationshipType(relationship) !== 'many_to_many';

/**
 * A repeated name between the same tables would merge two separate foreign
 * keys into one composite key, so names are numbered until they are unique.
 */
export const getDefaultRelationshipName = ({
    foreignTableName,
    foreignFieldName,
    relationships,
}: {
    foreignTableName: string;
    foreignFieldName: string;
    relationships: Pick<DBRelationship, 'name'>[];
}): string => {
    const usedNames = new Set(relationships.map(({ name }) => name));
    const baseName = `${foreignTableName}_${foreignFieldName}_fk`;

    let name = baseName;
    for (let suffix = 2; usedNames.has(name); suffix++) {
        name = `${baseName}_${suffix}`;
    }

    return name;
};

export type RelationshipProblem =
    | 'same_field'
    | 'already_exists'
    | 'incompatible_types';

interface RelationshipEndpoint {
    tableId: string;
    field: Pick<DBField, 'id' | 'type'>;
}

/** Why the two fields cannot be related, or null when they can. */
export const getRelationshipProblem = ({
    source,
    target,
    relationships,
    databaseType,
}: {
    source: RelationshipEndpoint;
    target: RelationshipEndpoint;
    relationships: DBRelationship[];
    databaseType: DatabaseType;
}): RelationshipProblem | null => {
    const key = (tableId: string, fieldId: string) => `${tableId}:${fieldId}`;
    const sourceKey = key(source.tableId, source.field.id);
    const targetKey = key(target.tableId, target.field.id);

    if (sourceKey === targetKey) {
        return 'same_field';
    }

    const exists = relationships.some((relationship) => {
        const ends = [
            key(relationship.sourceTableId, relationship.sourceFieldId),
            key(relationship.targetTableId, relationship.targetFieldId),
        ];
        return ends.includes(sourceKey) && ends.includes(targetKey);
    });
    if (exists) {
        return 'already_exists';
    }

    return areFieldTypesCompatible(
        source.field.type,
        target.field.type,
        databaseType
    )
        ? null
        : 'incompatible_types';
};
