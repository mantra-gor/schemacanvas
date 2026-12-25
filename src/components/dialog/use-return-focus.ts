import { useRef } from 'react';

/** Where the focus came from when a dialog opened, best place first. */
const returnTargets = new WeakMap<EventTarget, Element[]>();

/** A menu is gone when the dialog closes, so the button that opened it. */
const withoutMenu = (element: Element | null): Element | null => {
    const menu = element?.closest('[role=menu]');
    return menu
        ? withoutMenu(
              document.getElementById(
                  menu.getAttribute('aria-labelledby') ?? ''
              )
          )
        : element;
};

const getTargets = (): Element[] => {
    const element = withoutMenu(document.activeElement);
    if (!element) return [];
    // The button may be gone by then, or the whole dialog around it
    const dialog = element.closest('[role=dialog], [role=alertdialog]');
    return dialog
        ? [element, dialog, ...(returnTargets.get(dialog) ?? [])]
        : [element];
};

/**
 * Radix gives the focus back to the trigger of a dialog. The dialogs of the
 * app open from anywhere, so they remember what had the focus before.
 */
export const useReturnFocus = () => {
    const targetsRef = useRef<Element[]>([]);

    return {
        onOpenAutoFocus: (event: Event) => {
            targetsRef.current = getTargets();
            if (event.currentTarget) {
                returnTargets.set(event.currentTarget, targetsRef.current);
            }
        },
        onCloseAutoFocus: (event: Event) => {
            const target = targetsRef.current.find(
                (element) => element.isConnected
            );
            if (target instanceof HTMLElement) {
                event.preventDefault();
                target.focus();
            }
        },
    };
};
