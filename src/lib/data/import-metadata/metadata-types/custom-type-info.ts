import { z } from 'zod';

export interface DBCustomTypeFieldInfo {
    field: string;
    type: string;
}

export const DBCustomTypeFieldInfoSchema = z.object({
    field: z.string(),
    type: z.string(),
});

export interface DBCustomTypeInfo {
    schema: string;
    type: string;
    kind: 'enum' | 'composite' | 'domain';
    /** Of an enum */
    values?: string[] | null;
    /** Of a composite type */
    fields?: DBCustomTypeFieldInfo[] | null;
    /** What a domain stands for, and the rules it adds to its columns */
    base_type?: string | null;
    nullable?: boolean | null;
    default?: string | null;
    has_check?: boolean | null;
}

export const DBCustomTypeInfoSchema: z.ZodType<DBCustomTypeInfo> = z.object({
    schema: z.string(),
    type: z.string(),
    kind: z.enum(['enum', 'composite', 'domain']),
    values: z.array(z.string()).nullable().optional(),
    fields: z.array(DBCustomTypeFieldInfoSchema).nullable().optional(),
    base_type: z.string().nullable().optional(),
    nullable: z.boolean().nullable().optional(),
    default: z.string().nullable().optional(),
    has_check: z.boolean().nullable().optional(),
});
