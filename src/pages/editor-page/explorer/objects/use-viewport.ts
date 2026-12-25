import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { getScrollTopFor, type TreeItem, type Viewport } from './tree-layout';

/** Which part of the list is on screen, in steps of whole lines. */
export const useViewport = (lineHeight: number) => {
    const scrollRef = useRef<HTMLDivElement>(null);
    const [viewport, setViewport] = useState<Viewport>({ top: 0, height: 0 });

    useLayoutEffect(() => {
        const element = scrollRef.current;
        if (!element) return;

        const update = () => {
            const top = Math.floor(element.scrollTop / lineHeight) * lineHeight;
            const height = element.clientHeight + lineHeight;
            setViewport((current) =>
                current.top === top && current.height === height
                    ? current
                    : { top, height }
            );
        };
        update();
        element.addEventListener('scroll', update, { passive: true });
        const observer = new ResizeObserver(update);
        observer.observe(element);
        return () => {
            element.removeEventListener('scroll', update);
            observer.disconnect();
        };
    }, [lineHeight]);

    const scrollTo = useCallback(
        (item: TreeItem) => {
            const element = scrollRef.current;
            if (!element) return;
            element.scrollTop = getScrollTopFor(item, lineHeight, {
                top: element.scrollTop,
                height: element.clientHeight,
            });
        },
        [lineHeight]
    );

    return { scrollRef, viewport, scrollTo };
};
