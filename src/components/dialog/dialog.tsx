import React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import { ScrollArea } from '../scroll-area/scroll-area';
import { dialogOverlay, dialogPanel, focusRing } from '@/components/styles';
import { useReturnFocus } from './use-return-focus';

const Dialog = DialogPrimitive.Root;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
    React.ElementRef<typeof DialogPrimitive.Overlay>,
    React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
    <DialogPrimitive.Overlay
        ref={ref}
        className={cn(dialogOverlay, className)}
        {...props}
    />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const DialogContent = React.forwardRef<
    React.ElementRef<typeof DialogPrimitive.Content>,
    React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
        showClose?: boolean;
    }
>(({ className, children, showClose, ...props }, ref) => {
    const { t } = useTranslation();
    const returnFocus = useReturnFocus();

    return (
        <DialogPortal>
            <DialogOverlay />
            <DialogPrimitive.Content
                ref={ref}
                className={cn(dialogPanel, className)}
                {...returnFocus}
                {...props}
            >
                {children}
                {showClose && (
                    <DialogPrimitive.Close
                        aria-label={t('dialog.close')}
                        className={cn(
                            'absolute top-3.5 right-3.5 flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground max-sm:top-2.5 max-sm:right-2.5 max-sm:size-10',
                            focusRing
                        )}
                    >
                        <X className="size-4" />
                    </DialogPrimitive.Close>
                )}
            </DialogPrimitive.Content>
        </DialogPortal>
    );
});
DialogContent.displayName = DialogPrimitive.Content.displayName;

/** Title and one line of description, clear of the close button. */
const DialogHeader = ({
    className,
    ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
    <div
        className={cn('flex flex-col gap-1 pr-8 text-left', className)}
        {...props}
    />
);
DialogHeader.displayName = 'DialogHeader';

/** The main action comes last: at the right, on phones on top. */
const DialogFooter = ({
    className,
    ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
    <div
        className={cn(
            'flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end max-sm:[&_button]:h-10',
            className
        )}
        {...props}
    />
);
DialogFooter.displayName = 'DialogFooter';

const DialogTitle = React.forwardRef<
    React.ElementRef<typeof DialogPrimitive.Title>,
    React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
    <DialogPrimitive.Title
        ref={ref}
        className={cn(
            'text-lg leading-snug font-semibold tracking-tight wrap-break-word',
            className
        )}
        {...props}
    />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
    React.ElementRef<typeof DialogPrimitive.Description>,
    React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
    <DialogPrimitive.Description
        ref={ref}
        className={cn('text-sm text-muted-foreground', className)}
        {...props}
    />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

const DialogInternalContent = React.forwardRef<
    React.ElementRef<typeof ScrollArea>,
    React.ComponentPropsWithoutRef<typeof ScrollArea>
>(({ className, ...props }, ref) => (
    <ScrollArea
        ref={ref}
        className={cn(
            'flex max-h-screen flex-1 flex-col overflow-y-auto',
            className
        )}
        {...props}
    />
));
DialogInternalContent.displayName = 'DialogInternalContent';

export {
    Dialog,
    DialogPortal,
    DialogOverlay,
    DialogClose,
    DialogContent,
    DialogHeader,
    DialogFooter,
    DialogTitle,
    DialogDescription,
    DialogInternalContent,
};
