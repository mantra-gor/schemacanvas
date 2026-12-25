/** A field that looks like text until it is pointed at or edited. */
export const quietField =
    'h-8 border-transparent bg-transparent px-1.5 shadow-none hover:border-input focus-visible:bg-background [&[readonly]]:hover:border-transparent max-md:h-10 md:text-[13px]';

/** A field of the panel that shows its frame. */
export const panelField = 'h-8 px-2.5 max-md:h-10 md:text-[13px]';

/** A field for longer text. */
export const panelTextarea = 'min-h-16 px-2.5 py-1.5 text-base md:text-[13px]';

/** The heading of a group of properties. */
export const sectionHeading =
    'text-2xs font-medium tracking-wide text-muted-foreground uppercase';

/** The icon in the header of the panel. */
export const headerChip = 'size-7 rounded-md [&_svg]:size-4';
