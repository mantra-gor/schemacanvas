import React from 'react';
import { Label } from '@/components/label/label';
import { cn } from '@/lib/utils';
import { sectionHeading } from './styles';

/** What is between the header and the footer of the panel; it scrolls. */
export const InspectorBody: React.FC<
    React.PropsWithChildren<{ className?: string }>
> = ({ className, children }) => (
    <div
        className={cn(
            'flex min-h-0 flex-1 scrollbar-thin flex-col gap-5 overflow-y-auto p-3',
            className
        )}
    >
        {children}
    </div>
);

/** The bar at the bottom of the panel, for its main action. */
export const InspectorFooter: React.FC<React.PropsWithChildren> = ({
    children,
}) => (
    <div className="flex shrink-0 flex-wrap gap-2 border-t p-2">{children}</div>
);

export interface SectionProps {
    title: string;
    /** How many things the section lists. */
    count?: number;
    /** A button at the end of the heading. */
    action?: React.ReactNode;
    children: React.ReactNode;
}

export const Section: React.FC<SectionProps> = ({
    title,
    count,
    action,
    children,
}) => (
    <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
            <h3 className={sectionHeading}>
                {title}
                {count ? (
                    <span className="pl-1.5 font-normal tabular-nums">
                        {count}
                    </span>
                ) : null}
            </h3>
            {action}
        </div>
        {children}
    </section>
);

export interface PropertyProps {
    label: string;
    htmlFor?: string;
    /** Puts the label above the control, which then has the whole width. */
    stacked?: boolean;
    children: React.ReactNode;
}

/** The label of a property and the control that changes it. */
export const Property: React.FC<PropertyProps> = ({
    label,
    htmlFor,
    stacked,
    children,
}) => (
    <div
        className={cn(
            'grid gap-x-3 gap-y-1.5',
            !stacked && 'grid-cols-[6rem_minmax(0,1fr)] items-center'
        )}
    >
        <Label
            htmlFor={htmlFor}
            className="text-xs font-normal text-muted-foreground"
        >
            {label}
        </Label>
        {children}
    </div>
);
