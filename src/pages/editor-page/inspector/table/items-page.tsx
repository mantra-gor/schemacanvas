import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { useDiagram } from '@/hooks/use-diagram';
import { EmptyList } from '../parts/empty-list';
import { InspectorBody, InspectorFooter } from '../parts/inspector-layout';

export interface ItemsPageProps {
    isEmpty: boolean;
    emptyIcon: LucideIcon;
    emptyText: string;
    /** The buttons that add an item. */
    actions: React.ReactNode;
    children: React.ReactNode;
}

/**
 * A tab with a list. What adds an item is in the footer, and under the text
 * as long as the list is empty.
 */
export const ItemsPage: React.FC<ItemsPageProps> = ({
    isEmpty,
    emptyIcon,
    emptyText,
    actions,
    children,
}) => {
    const { readonly } = useDiagram();

    if (isEmpty) {
        return (
            <InspectorBody>
                <EmptyList icon={emptyIcon} text={emptyText}>
                    {readonly ? null : (
                        <div className="flex flex-wrap justify-center gap-2">
                            {actions}
                        </div>
                    )}
                </EmptyList>
            </InspectorBody>
        );
    }

    return (
        <>
            <InspectorBody className="gap-0 px-1.5">{children}</InspectorBody>
            {readonly ? null : <InspectorFooter>{actions}</InspectorFooter>}
        </>
    );
};
