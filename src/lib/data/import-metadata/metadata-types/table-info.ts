import { z } from 'zod';

export interface TableInfo {
    schema: string;
    table: string;
    /** `TABLE` or, for one made of partitions, `PARTITIONED TABLE` */
    type?: string;
    comment?: string | null;
    /**
     * The statements that create the table and its indexes, from databases
     * that keep them. They say everything, so nothing else needs to be given.
     */
    sql?: string | null;
}

export const TableInfoSchema: z.ZodType<TableInfo> = z.object({
    schema: z.string(),
    table: z.string(),
    type: z.string().optional(),
    comment: z.string().nullable().optional(),
    sql: z.string().nullable().optional(),
});
