import { useCallback, useSyncExternalStore } from 'react';

export interface FullscreenResult {
    isSupported: boolean;
    isFullscreen: boolean;
    toggleFullscreen: () => Promise<void>;
}

// Safari before 16.4 only has the prefixed API.
interface PrefixedDocument {
    webkitFullscreenEnabled?: boolean;
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => Promise<void> | void;
}

interface PrefixedElement {
    webkitRequestFullscreen?: () => Promise<void> | void;
}

const prefixed = () => document as Document & PrefixedDocument;

const getIsSupported = (): boolean =>
    typeof document !== 'undefined' &&
    !!(document.fullscreenEnabled || prefixed().webkitFullscreenEnabled);

const getFullscreenElement = (): Element | null =>
    document.fullscreenElement ?? prefixed().webkitFullscreenElement ?? null;

const subscribe = (onChange: () => void) => {
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
        document.removeEventListener('fullscreenchange', onChange);
        document.removeEventListener('webkitfullscreenchange', onChange);
    };
};

const getSnapshot = () => getFullscreenElement() !== null;

/**
 * Fullscreen for the whole document, so dialogs, menus and toasts (portals
 * on document.body) stay visible. Esc is handled by the browser and reported
 * through `fullscreenchange`. A rejected request (not triggered by a user
 * gesture, blocked by policy) leaves the state unchanged.
 */
export const useFullscreen = (): FullscreenResult => {
    const isFullscreen = useSyncExternalStore(
        subscribe,
        getSnapshot,
        () => false
    );
    const isSupported = getIsSupported();

    const toggleFullscreen = useCallback(async () => {
        if (!getIsSupported()) {
            return;
        }

        try {
            if (getFullscreenElement()) {
                if (document.exitFullscreen) {
                    await document.exitFullscreen();
                } else {
                    await prefixed().webkitExitFullscreen?.();
                }
                return;
            }

            const element = document.documentElement as HTMLElement &
                PrefixedElement;
            if (element.requestFullscreen) {
                await element.requestFullscreen({ navigationUI: 'hide' });
            } else {
                await element.webkitRequestFullscreen?.();
            }
        } catch (error) {
            console.warn('Fullscreen request was rejected', error);
        }
    }, []);

    return { isSupported, isFullscreen, toggleFullscreen };
};
