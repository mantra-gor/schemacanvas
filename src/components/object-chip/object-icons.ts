import type { LucideIcon } from 'lucide-react';
import {
    Group,
    Link2,
    Shapes,
    Spline,
    StickyNote,
    Table2,
    View,
} from 'lucide-react';

export type ObjectKind =
    | 'table'
    | 'view'
    | 'relationship'
    | 'dependency'
    | 'area'
    | 'note'
    | 'customType';

/** One icon for each kind of object, everywhere in the app. */
export const objectIcons: Record<ObjectKind, LucideIcon> = {
    table: Table2,
    view: View,
    relationship: Spline,
    dependency: Link2,
    area: Group,
    note: StickyNote,
    customType: Shapes,
};
