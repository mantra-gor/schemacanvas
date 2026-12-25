import React from 'react';
import type { AlertDialogProps } from '@radix-ui/react-alert-dialog';
import { TriangleAlert } from 'lucide-react';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/alert-dialog/alert-dialog';
import { buttonVariants } from '@/components/button/button-variants';
import { useAlert } from '@/context/alert-context/alert-context';

export interface BaseAlertDialogProps {
    title: string;
    description?: string;
    actionLabel?: string;
    closeLabel?: string;
    /** The action takes something away for good. */
    destructive?: boolean;
    onAction?: () => void;
    dialog?: AlertDialogProps;
    onClose?: () => void;
    content?: React.ReactNode;
}

export const BaseAlertDialog: React.FC<BaseAlertDialogProps> = ({
    title,
    description,
    actionLabel,
    closeLabel,
    destructive,
    onAction,
    dialog,
    content,
    onClose,
}) => {
    const { closeAlert } = useAlert();

    return (
        <AlertDialog
            {...dialog}
            onOpenChange={(open) => {
                if (!open) {
                    closeAlert();
                }
            }}
        >
            <AlertDialogContent className="max-w-md">
                <div className="flex gap-4 max-sm:flex-col">
                    {destructive ? (
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-danger/10 text-danger">
                            <TriangleAlert className="size-5" />
                        </span>
                    ) : null}
                    <AlertDialogHeader className="min-w-0 flex-1">
                        <AlertDialogTitle>{title}</AlertDialogTitle>
                        {description ? (
                            <AlertDialogDescription>
                                {description}
                            </AlertDialogDescription>
                        ) : null}
                        {content}
                    </AlertDialogHeader>
                </div>
                <AlertDialogFooter>
                    {closeLabel ? (
                        <AlertDialogCancel
                            onClick={() => {
                                onClose?.();
                                closeAlert();
                            }}
                        >
                            {closeLabel}
                        </AlertDialogCancel>
                    ) : null}
                    {actionLabel ? (
                        <AlertDialogAction
                            className={
                                destructive
                                    ? buttonVariants({ variant: 'destructive' })
                                    : undefined
                            }
                            onClick={() => {
                                onAction?.();
                                closeAlert();
                            }}
                        >
                            {actionLabel}
                        </AlertDialogAction>
                    ) : null}
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
};
