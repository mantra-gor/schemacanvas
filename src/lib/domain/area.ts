import { z } from 'zod';
import { defaultAreaColor } from '@/lib/colors';
import { colorSchema, lengthSchema } from './layout-schemas';

export interface Area {
    id: string;
    name: string;
    x: number;
    y: number;
    width: number;
    height: number;
    color: string;
    order?: number;
}

export const areaSchema: z.ZodType<Area> = z.object({
    id: z.string(),
    name: z.string(),
    x: lengthSchema,
    y: lengthSchema,
    width: lengthSchema,
    height: lengthSchema,
    color: colorSchema(defaultAreaColor),
    order: z.number().optional(),
});
