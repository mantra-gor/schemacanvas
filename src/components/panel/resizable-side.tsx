import React, { useState } from 'react';
import {
    readLocalNumber,
    writeLocalConfig,
} from '@/context/local-config-context/local-config-storage';
import { cn } from '@/lib/utils';

export interface ResizableSideProps {
    side: 'left' | 'right';
    /** Where the browser remembers the width. */
    storageKey: string;
    defaultWidth: number;
    minWidth: number;
    maxWidth: number;
    resizeLabel: string;
    children: React.ReactNode;
}

const KEYBOARD_STEP = 16;

/** Something beside the canvas whose width can be changed by dragging. */
export const ResizableSide: React.FC<ResizableSideProps> = ({
    side,
    storageKey,
    defaultWidth,
    minWidth,
    maxWidth,
    resizeLabel,
    children,
}) => {
    const [width, setWidth] = useState(() =>
        readLocalNumber(storageKey, minWidth, maxWidth, defaultWidth)
    );
    const [isDragging, setIsDragging] = useState(false);
    const direction = side === 'left' ? 1 : -1;

    const resize = (newWidth: number) => {
        const allowed = Math.round(
            Math.min(maxWidth, Math.max(minWidth, newWidth))
        );
        setWidth(allowed);
        writeLocalConfig(storageKey, `${allowed}`);
    };

    const startDragging = (event: React.PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        event.preventDefault();
        const handle = event.currentTarget;
        const startX = event.clientX;
        // Narrow windows show less than the chosen width
        const startWidth =
            handle.parentElement?.getBoundingClientRect().width ?? width;
        handle.setPointerCapture(event.pointerId);
        setIsDragging(true);

        const drag = ({ clientX }: PointerEvent) =>
            resize(startWidth + direction * (clientX - startX));
        const stop = () => {
            handle.removeEventListener('pointermove', drag);
            handle.removeEventListener('lostpointercapture', stop);
            setIsDragging(false);
        };
        handle.addEventListener('pointermove', drag);
        handle.addEventListener('lostpointercapture', stop);
    };

    const resizeWithKeys = (event: React.KeyboardEvent) => {
        const steps = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!steps) return;
        event.preventDefault();
        resize(width + direction * steps * KEYBOARD_STEP);
    };

    return (
        <div
            className="relative h-full max-w-[40vw] shrink-0"
            style={{ width }}
        >
            {children}
            <div
                role="separator"
                tabIndex={0}
                aria-label={resizeLabel}
                aria-orientation="vertical"
                aria-valuenow={width}
                aria-valuemin={minWidth}
                aria-valuemax={maxWidth}
                className={cn(
                    'group absolute inset-y-0 z-10 flex w-2 cursor-col-resize touch-none items-center justify-center outline-hidden',
                    side === 'left' ? 'left-full' : 'right-full'
                )}
                onPointerDown={startDragging}
                onKeyDown={resizeWithKeys}
                onDoubleClick={() => resize(defaultWidth)}
            >
                <div
                    className={cn(
                        'h-10 w-1 rounded-full bg-ring opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100',
                        isDragging && 'opacity-100'
                    )}
                />
            </div>
        </div>
    );
};
