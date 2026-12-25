import React from 'react';
import { Label } from '@/components/label/label';
import { cn } from '@/lib/utils';

export interface FormRowProps {
    label: string;
    className?: string;
    /** One control, with the same text as its aria-label. */
    children: React.ReactNode;
}

export const FormRow: React.FC<FormRowProps> = ({
    label,
    className,
    children,
}) => (
    <div
        className={cn(
            'flex min-w-0 flex-1 flex-col gap-1.5 *:[[role=combobox]]:h-9 *:[[role=combobox]]:bg-background max-sm:*:[[role=combobox]]:h-10',
            className
        )}
    >
        <Label className="text-xs leading-normal text-muted-foreground">
            {label}
        </Label>
        {children}
    </div>
);
