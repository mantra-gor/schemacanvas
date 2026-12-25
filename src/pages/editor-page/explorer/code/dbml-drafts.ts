export type DBMLFormat = 'inline' | 'standard';

export interface DBMLDraft {
    dbml: string;
    format: DBMLFormat;
    /** What the diagram said when the edit began */
    original: string;
}

/**
 * Edits that are neither accepted nor undone, by diagram. They outlive the
 * panel, so that a look at another section does not cost what was typed.
 */
const drafts = new Map<string, DBMLDraft>();

export const getDBMLDraft = (diagramId: string): DBMLDraft | undefined =>
    drafts.get(diagramId);

export const setDBMLDraft = (diagramId: string, draft?: DBMLDraft): void => {
    if (draft) {
        drafts.set(diagramId, draft);
    } else {
        drafts.delete(diagramId);
    }
};
