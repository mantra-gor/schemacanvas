import type { DBRelationship } from '@/lib/domain/db-relationship';
import { determineRelationshipType } from '@/lib/domain/db-relationship';
import { isForeignKeyOnSource } from '@/lib/relationships/relationship-utils';

/** The side with the column that holds the foreign key, if there is one. */
export const getForeignKeySide = (
    relationship: DBRelationship
): 'source' | 'target' | undefined => {
    if (determineRelationshipType(relationship) === 'many_to_many') {
        return undefined;
    }
    return isForeignKeyOnSource(relationship) ? 'source' : 'target';
};

/** Field id -> the relationship in which this field is the foreign key. */
export const getForeignKeysOfTable = (
    tableId: string,
    relationships: DBRelationship[]
): Map<string, DBRelationship> =>
    new Map(
        relationships.flatMap((relationship) => {
            const side = getForeignKeySide(relationship);
            return side && relationship[`${side}TableId`] === tableId
                ? [[relationship[`${side}FieldId`], relationship] as const]
                : [];
        })
    );
