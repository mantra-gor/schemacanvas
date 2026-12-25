import React from 'react';
import { Button } from '@/components/button/button';
import { cn } from '@/lib/utils';

export interface CanvasNoticeProps {
    icon: React.ReactNode;
    text: string;
    action?: { label: string; onClick: () => void };
    /** In the middle of the canvas, when there is nothing else to see. */
    isCentered?: boolean;
}

/** Says what is going on with the canvas, and offers the way out. */
export const CanvasNotice: React.FC<CanvasNoticeProps> = ({
    icon,
    text,
    action,
    isCentered = false,
}) => (
    <div
        className={cn(
            'pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-3',
            isCentered && 'bottom-3 items-center'
        )}
    >
        <div
            role="status"
            className={cn(
                // Late, so that what is over in no time does not flash
                'pointer-events-auto flex min-h-10 animate-in items-center gap-2.5 rounded-full border bg-card py-1 pl-3.5 text-[13px] text-card-foreground shadow-lg shadow-overlay/10 delay-200 duration-200 fade-in-0 fill-mode-backwards slide-in-from-top-2 motion-reduce:animate-none dark:shadow-overlay/50 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-muted-foreground',
                action ? 'pr-1' : 'pr-4'
            )}
        >
            {icon}
            {text}
            {action ? (
                <Button
                    variant="strong"
                    size="sm"
                    className="h-10 rounded-full md:h-8"
                    onClick={action.onClick}
                >
                    {action.label}
                </Button>
            ) : null}
        </div>
    </div>
);
