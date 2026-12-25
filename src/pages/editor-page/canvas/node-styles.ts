/**
 * The frame of what is selected. The bright halo alone would get lost on
 * light paper, so there is a dark line inside of it.
 */
export const selectedFrame =
    'border-line-active shadow-[0_0_0_5px_var(--color-highlight)] ring-2 ring-line-active';

/** A button in the header of a table, which is dark, or of a view, which is light. */
export const headerButton =
    'size-6 rounded-sm text-current opacity-75 hover:bg-current/15 hover:text-current hover:opacity-100';

/** The corners of areas and notes, to drag them to another size. */
export const resizeHandle =
    'size-2.5 rounded-full border-[1.5px] border-handle-border bg-handle';
