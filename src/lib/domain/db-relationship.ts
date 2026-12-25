import { z } from 'zod';

export const REFERENTIAL_ACTIONS = [
    'no action',
    'restrict',
    'cascade',
    'set null',
    'set default',
] as const;
export type ReferentialAction = (typeof REFERENTIAL_ACTIONS)[number];

/** Normalizes any casing/spacing found in SQL, DBML or metadata; unknown -> null */
export const parseReferentialAction = (
    action: string | null | undefined
): ReferentialAction | null => {
    const normalized = action
        ?.trim()
        .toLowerCase()
        .replace(/[\s_]+/g, ' ');
    return (
        REFERENTIAL_ACTIONS.find((candidate) => candidate === normalized) ??
        null
    );
};

export interface DBRelationship {
    id: string;
    name: string;
    sourceSchema?: string | null;
    sourceTableId: string;
    targetSchema?: string | null;
    targetTableId: string;
    sourceFieldId: string;
    targetFieldId: string;
    sourceCardinality: Cardinality;
    targetCardinality: Cardinality;
    /** Absent/null means the database default (NO ACTION). */
    onDelete?: ReferentialAction | null;
    onUpdate?: ReferentialAction | null;
    createdAt: number;
}

export const dbRelationshipSchema: z.ZodType<DBRelationship> = z.object({
    id: z.string(),
    name: z.string(),
    sourceSchema: z.string().or(z.null()).optional(),
    sourceTableId: z.string(),
    targetSchema: z.string().or(z.null()).optional(),
    targetTableId: z.string(),
    sourceFieldId: z.string(),
    targetFieldId: z.string(),
    sourceCardinality: z.union([z.literal('one'), z.literal('many')]),
    targetCardinality: z.union([z.literal('one'), z.literal('many')]),
    onDelete: z.enum(REFERENTIAL_ACTIONS).or(z.null()).optional(),
    onUpdate: z.enum(REFERENTIAL_ACTIONS).or(z.null()).optional(),
    createdAt: z.number(),
});

export type RelationshipType =
    | 'one_to_one'
    | 'one_to_many'
    | 'many_to_one'
    | 'many_to_many';
export type Cardinality = 'one' | 'many';

export const determineRelationshipType = ({
    sourceCardinality,
    targetCardinality,
}: {
    sourceCardinality: Cardinality;
    targetCardinality: Cardinality;
}): RelationshipType => {
    if (sourceCardinality === 'one' && targetCardinality === 'one')
        return 'one_to_one';
    if (sourceCardinality === 'one' && targetCardinality === 'many')
        return 'one_to_many';
    if (sourceCardinality === 'many' && targetCardinality === 'one')
        return 'many_to_one';
    return 'many_to_many';
};

export const determineCardinalities = (
    relationshipType: RelationshipType
): {
    sourceCardinality: Cardinality;
    targetCardinality: Cardinality;
} => {
    switch (relationshipType) {
        case 'one_to_one':
            return { sourceCardinality: 'one', targetCardinality: 'one' };
        case 'one_to_many':
            return { sourceCardinality: 'one', targetCardinality: 'many' };
        case 'many_to_one':
            return { sourceCardinality: 'many', targetCardinality: 'one' };
        case 'many_to_many':
            return { sourceCardinality: 'many', targetCardinality: 'many' };
    }
};
