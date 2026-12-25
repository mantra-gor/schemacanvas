import { z } from 'zod';

/** One pair of columns of a foreign key */
export interface ForeignKeyInfo {
    schema: string;
    table: string;
    column: string;
    foreign_key_name: string;
    reference_schema?: string | null;
    reference_table: string;
    /** Missing when the key relies on the referenced primary key */
    reference_column?: string | null;
    /** The definition, or as much of it as names the ON DELETE and ON UPDATE */
    fk_def?: string | null;
    position: number;
}

export const ForeignKeyInfoSchema: z.ZodType<ForeignKeyInfo> = z.object({
    schema: z.string(),
    table: z.string(),
    column: z.string(),
    foreign_key_name: z.string(),
    reference_schema: z.string().nullable().optional(),
    reference_table: z.string(),
    reference_column: z.string().nullable().optional(),
    fk_def: z.string().nullable().optional(),
    position: z.number(),
});
