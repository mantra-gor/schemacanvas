import { useCallback, useMemo } from 'react';
import { useDiagram } from '@/hooks/use-diagram';
import type {
    DBRelationship,
    ReferentialAction,
    RelationshipType,
} from '@/lib/domain/db-relationship';
import {
    getCardinalityUpdate,
    getForeignKeyMembers,
    getSwitchTablesUpdate,
} from '@/lib/relationships/relationship-utils';

/**
 * Edits a relationship together with the other columns of its composite
 * foreign key, so the key never ends up with conflicting settings.
 */
export const useForeignKeyEditor = (relationship: DBRelationship) => {
    const { relationships, updateRelationship } = useDiagram();

    const members = useMemo(
        () => getForeignKeyMembers(relationship, relationships),
        [relationship, relationships]
    );

    // Started together, not one after another: the history merges the changes of
    // one synchronous task, so a composite key is undone in a single step
    const updateMembers = useCallback(
        async (
            getUpdate: (member: DBRelationship) => Partial<DBRelationship>
        ) => {
            await Promise.all(
                members.map((member) =>
                    updateRelationship(member.id, getUpdate(member))
                )
            );
        },
        [members, updateRelationship]
    );

    return {
        members,
        rename: useCallback(
            (name: string) => updateMembers(() => ({ name })),
            [updateMembers]
        ),
        setCardinality: useCallback(
            (type: RelationshipType) =>
                updateMembers((member) => getCardinalityUpdate(member, type)),
            [updateMembers]
        ),
        switchTables: useCallback(
            () => updateMembers(getSwitchTablesUpdate),
            [updateMembers]
        ),
        setReferentialAction: useCallback(
            (
                event: 'onDelete' | 'onUpdate',
                action: ReferentialAction | null
            ) => updateMembers(() => ({ [event]: action })),
            [updateMembers]
        ),
    };
};
