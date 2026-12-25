import { z } from 'zod';
import { isDiagramColor, withoutEarlierColor } from '@/lib/colors';

/** A position or size. JSON can hold 1e999, which is read as Infinity. */
export const lengthSchema = z.number().finite();

/**
 * Colors end up in CSS. Another value could be `url(...)`, with which a file
 * or the clipboard would make the browser contact a server.
 */
export const colorSchema = (fallback: string) =>
    z
        .string()
        .transform((color) =>
            isDiagramColor(color) ? withoutEarlierColor(color) : fallback
        );
