import { type TableNodeType } from './table-node/table-node';
import {
    getTableDimensions,
    calcTableHeight,
    type DBTable,
    MIN_TABLE_SIZE,
} from '@/lib/domain/db-table';

export { calcTableHeight, getTableDimensions };

const calcRect = ({
    node,
    table,
}: ExactlyOne<{ table: DBTable; node: TableNodeType }>) => {
    const id = node?.id ?? table?.id ?? '';
    const x = node?.position.x ?? table?.x ?? 0;
    const y = node?.position.y ?? table?.y ?? 0;
    const width =
        node?.measured?.width ??
        node?.data.table.width ??
        table?.width ??
        MIN_TABLE_SIZE;
    const height = node
        ? (node?.measured?.height ?? calcTableHeight(node.data.table))
        : calcTableHeight(table);

    return {
        id,
        left: x,
        right: x + width,
        top: y,
        bottom: y + height,
    };
};

/**
 * All pairs of overlapping tables. Sweeps over the tables sorted by their
 * left edge, so only horizontally overlapping candidates are compared.
 */
export const findOverlappingTables = ({
    tables,
    nodes,
}: ExactlyOne<{
    nodes: TableNodeType[];
    tables: DBTable[];
}>): { graph: Map<string, string[]> } => {
    const rects = (
        tables
            ? tables.map((table) => calcRect({ table }))
            : nodes.map((node) => calcRect({ node }))
    ).sort((a, b) => a.left - b.left);

    const graph = new Map<string, string[]>();
    const link = (a: string, b: string) => {
        const list = graph.get(a);
        if (list) {
            list.push(b);
        } else {
            graph.set(a, [b]);
        }
    };

    for (let i = 0; i < rects.length; i++) {
        const rect = rects[i];
        for (let j = i + 1; j < rects.length; j++) {
            const other = rects[j];
            if (other.left >= rect.right) {
                break;
            }
            if (rect.top < other.bottom && rect.bottom > other.top) {
                link(rect.id, other.id);
                link(other.id, rect.id);
            }
        }
    }

    return { graph };
};
