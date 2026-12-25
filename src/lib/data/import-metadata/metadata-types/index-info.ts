import { z } from 'zod';

/** One column of an index */
export interface IndexInfo {
    schema: string;
    table: string;
    name: string;
    /** Missing for an expression */
    column?: string | null;
    column_position: number;
    unique: boolean;
    index_type?: string | null;
    /** Covers only the rows that meet a condition */
    is_partial?: boolean | null;
}

export const IndexInfoSchema: z.ZodType<IndexInfo> = z.object({
    schema: z.string(),
    table: z.string(),
    name: z.string(),
    column: z.string().nullable().optional(),
    column_position: z.number(),
    unique: z.boolean(),
    index_type: z.string().nullable().optional(),
    is_partial: z.boolean().nullable().optional(),
});
