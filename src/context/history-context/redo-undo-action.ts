import type { DiagramPatch } from '../diagram-context/diagram-state';

/**
 * One undo step: every change made by a single user action, in order. Patches
 * hold only what changed, so undoing a step leaves unrelated edits alone.
 */
export interface RedoUndoAction {
    patches: DiagramPatch[];
}
