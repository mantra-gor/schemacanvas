import React from 'react';
import { ChevronRight } from 'lucide-react';
import { ObjectChip } from '@/components/object-chip/object-chip';
import type { ObjectKind } from '@/components/object-chip/object-icons';
import { focusRing } from '@/components/styles';
import type { InspectedObject } from '@/context/layout-context/layout-context';
import { useLayout } from '@/hooks/use-layout';
import { cn } from '@/lib/utils';

export interface ObjectLinkProps {
    object: InspectedObject;
    /** The icon, when it is not the one of the object's kind. */
    icon?: ObjectKind;
    color?: string;
    label: string;
    /** Something quiet at the end of the line. */
    detail?: React.ReactNode;
}

/** Something else in the diagram. A click shows its properties. */
export const ObjectLink: React.FC<ObjectLinkProps> = ({
    object,
    icon,
    color,
    label,
    detail,
}) => {
    const { inspect } = useLayout();

    return (
        <button
            type="button"
            title={label}
            className={cn(
                'group flex h-8 w-full items-center gap-2 rounded-md px-1.5 text-left text-base transition-colors hover:bg-accent max-md:h-10 md:text-[13px]',
                focusRing
            )}
            onClick={() => inspect(object)}
        >
            <ObjectChip kind={icon ?? object.kind} color={color} />
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {detail ? (
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {detail}
                </span>
            ) : null}
            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground opacity-60 group-hover:opacity-100" />
        </button>
    );
};
