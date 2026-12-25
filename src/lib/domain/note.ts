import { z } from 'zod';
import { defaultNoteColor } from '@/lib/colors';
import { colorSchema, lengthSchema } from './layout-schemas';

export interface Note {
    id: string;
    content: string;
    x: number;
    y: number;
    width: number;
    height: number;
    color: string;
    order?: number;
}

export const noteSchema: z.ZodType<Note> = z.object({
    id: z.string(),
    content: z.string(),
    x: lengthSchema,
    y: lengthSchema,
    width: lengthSchema,
    height: lengthSchema,
    color: colorSchema(defaultNoteColor),
    order: z.number().optional(),
});
