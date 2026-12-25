/** What a new version of the diagram does to a table, an area or a column. */
export type DiffStatus = 'added' | 'removed' | 'changed';

/** The frame around such a table or area. */
export const diffFrames: Record<DiffStatus, string> = {
    added: 'outline-3 outline-offset-4 outline-added',
    removed: 'outline-3 outline-offset-4 outline-removed',
    changed: 'outline-3 outline-offset-4 outline-changed',
};
