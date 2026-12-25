import { z } from 'zod';

export interface ViewInfo {
    schema: string;
    view_name: string;
    materialized?: boolean;
    comment?: string | null;
    /** Tables and views it reads */
    sources?: { schema: string; table: string }[];
    /** The query of the view, read for its sources when they are not given */
    view_definition?: string | null;
    /** The statement that creates the view, which says everything */
    sql?: string | null;
}

export const ViewInfoSchema: z.ZodType<ViewInfo> = z.object({
    schema: z.string(),
    view_name: z.string(),
    materialized: z.boolean().optional(),
    comment: z.string().nullable().optional(),
    sources: z
        .array(z.object({ schema: z.string(), table: z.string() }))
        .optional(),
    view_definition: z.string().nullable().optional(),
    sql: z.string().nullable().optional(),
});
