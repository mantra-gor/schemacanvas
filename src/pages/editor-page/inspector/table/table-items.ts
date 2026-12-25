import type { DBTable } from '@/lib/domain/db-table';

/** What the lists of columns, indexes and checks of a table have in common. */
export interface TableItemsProps {
    table: DBTable;
    /** The item that shows everything about it. */
    openId?: string;
    onOpen: (id: string | undefined) => void;
    /** The item that was just added: it gets the cursor. */
    newId?: string;
    onAdd: () => void;
}
