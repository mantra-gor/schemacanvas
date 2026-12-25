/** Class names that several components share, so that they look the same. */

const OPEN_AND_CLOSE =
    'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95';

const SLIDE_FROM_TRIGGER =
    'data-[side=bottom]:slide-in-from-top-1 data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1 data-[side=top]:slide-in-from-bottom-1';

/** Keyboard focus. */
export const focusRing =
    'outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background';

/** Menus, lists and popovers that float above the page. */
export const floatingPanel = `z-50 rounded-lg border bg-popover text-popover-foreground shadow-xl shadow-overlay/15 outline-hidden dark:shadow-overlay/60 ${OPEN_AND_CLOSE} ${SLIDE_FROM_TRIGGER}`;

/** One line of a menu. */
export const menuItem =
    'relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-40 data-[state=open]:bg-accent [&_svg]:shrink-0';

/** The mark in front of a menu line that can be checked. */
export const menuItemMark =
    'absolute left-2 flex size-3.5 items-center justify-center text-link';

export const menuLabel =
    'px-2 pt-1.5 pb-1 text-2xs font-medium tracking-wide text-muted-foreground uppercase';

export const menuSeparator = '-mx-1 my-1 h-px bg-border';

export const menuShortcut =
    'ml-auto pl-6 font-mono text-2xs text-muted-foreground';

/** Dims the page behind a dialog. */
export const dialogOverlay =
    'fixed inset-0 z-50 bg-overlay/50 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 motion-reduce:animate-none! dark:bg-overlay/70';

/** Leaves 8 px of the page around it, however small the screen is. */
export const dialogPanel = `fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 grid-cols-1 gap-5 overflow-y-auto rounded-xl border bg-background p-6 shadow-2xl shadow-overlay/25 outline-hidden duration-200 motion-reduce:animate-none! ${OPEN_AND_CLOSE}`;
