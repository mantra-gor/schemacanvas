import { z } from 'zod';

export interface ColumnInfo {
    schema: string;
    table: string;
    name: string;
    /** As a column definition would say it, e.g. `numeric(10,2)[]` */
    type: string;
    ordinal_position: number;
    nullable: boolean;
    default?: string | null;
    /** MySQL and MariaDB: what kind of default it is, ON UPDATE, … */
    extra?: string | null;
    collation?: string | null;
    comment?: string | null;
    /** The database numbers new rows by itself */
    is_identity?: boolean | null;
    /** Computed from other columns */
    is_generated?: boolean | null;
}

export const ColumnInfoSchema: z.ZodType<ColumnInfo> = z.object({
    schema: z.string(),
    table: z.string(),
    name: z.string(),
    type: z.string(),
    ordinal_position: z.number(),
    nullable: z.boolean(),
    default: z.string().nullable().optional(),
    extra: z.string().nullable().optional(),
    collation: z.string().nullable().optional(),
    comment: z.string().nullable().optional(),
    is_identity: z.boolean().nullable().optional(),
    is_generated: z.boolean().nullable().optional(),
});
