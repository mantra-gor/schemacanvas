import { z } from 'zod';

/** One column of a primary key */
export interface PrimaryKeyInfo {
    schema: string;
    table: string;
    column: string;
    /** Name of the constraint */
    name?: string | null;
    position: number;
}

export const PrimaryKeyInfoSchema: z.ZodType<PrimaryKeyInfo> = z.object({
    schema: z.string(),
    table: z.string(),
    column: z.string(),
    name: z.string().nullable().optional(),
    position: z.number(),
});
