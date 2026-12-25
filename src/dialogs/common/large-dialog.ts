/** Dialogs of one height: the header and the footer stay, the middle scrolls. */
export const largeDialog =
    'flex h-[calc(100dvh-1rem)] flex-col gap-0 overflow-hidden p-0 md:h-[min(42rem,calc(100dvh-1rem))] md:max-w-240';

export const largeDialogHeader =
    'shrink-0 border-b py-4 pr-14 pl-6 max-sm:pl-5';

export const largeDialogFooter =
    'shrink-0 flex-row flex-wrap items-center border-t px-6 py-3.5 max-sm:px-5';
