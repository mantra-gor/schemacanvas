import React, { useId } from 'react';
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from '@/components/tabs/tabs';
import { cn } from '@/lib/utils';

export interface PillSwitchProps<T extends string> {
    label: string;
    isLabelVisible?: boolean;
    value: T;
    options: { value: T; label: string }[];
    onChange: (value: T) => void;
    /** What the choice changes. */
    children: React.ReactNode;
}

export const PillSwitch = <T extends string>({
    label,
    isLabelVisible,
    value,
    options,
    onChange,
    children,
}: PillSwitchProps<T>) => {
    const id = useId();

    return (
        <Tabs
            value={value}
            onValueChange={(value) => onChange(value as T)}
            className="flex min-w-0 flex-col"
        >
            <span
                id={id}
                className={cn(
                    'mb-1.5 text-2xs font-medium tracking-wide text-muted-foreground uppercase',
                    !isLabelVisible && 'sr-only'
                )}
            >
                {label}
            </span>
            <TabsList
                aria-labelledby={id}
                className="h-auto w-full flex-wrap gap-0.5"
            >
                {options.map((option) => (
                    <TabsTrigger
                        key={option.value}
                        value={option.value}
                        className="h-7! flex-1 px-2! text-[13px] max-sm:h-10!"
                    >
                        {option.label}
                    </TabsTrigger>
                ))}
            </TabsList>
            <TabsContent value={value} tabIndex={-1} className="mt-4">
                {children}
            </TabsContent>
        </Tabs>
    );
};
