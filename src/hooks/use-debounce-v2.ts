import { useCallback, useEffect, useRef } from 'react';

const waiting = new Set<() => void>();

/** Runs every waiting call at once, for when the page is about to close. */
export const flushDebounced = () => [...waiting].forEach((run) => run());

/**
 * Returns a stable function that runs the callback once no new call arrives
 * for `delay` milliseconds. The most recent callback is always the one that
 * runs, and a pending call still runs after unmount so edits are not lost.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useDebounce<T extends (...args: any[]) => any>(
    callback: T,
    delay: number
): (...args: Parameters<T>) => void {
    const callbackRef = useRef(callback);
    const cancelRef = useRef<() => void>();

    useEffect(() => {
        callbackRef.current = callback;
    }, [callback]);

    return useCallback(
        (...args: Parameters<T>) => {
            cancelRef.current?.();

            const run = () => {
                cancel();
                callbackRef.current(...args);
            };
            const timeout = setTimeout(run, delay);
            const cancel = () => {
                clearTimeout(timeout);
                waiting.delete(run);
            };
            waiting.add(run);
            cancelRef.current = cancel;
        },
        [delay]
    );
}
