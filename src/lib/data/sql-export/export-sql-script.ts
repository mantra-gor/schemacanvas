import type { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import { renderModel } from './engine/render';
import { buildModel } from './engine/schema-model';

export interface SQLExportResult {
    sql: string;
    /** Human readable notes about anything the target dialect cannot express. */
    warnings: string[];
}

/**
 * Deterministic, offline SQL export for every source/target dialect pair.
 * `warnings` lists everything the target cannot express or that was
 * approximated; it is empty when nothing was lost.
 */
export const exportSQL = (
    diagram: Diagram,
    targetDatabaseType: DatabaseType
): SQLExportResult => {
    if (!diagram.tables?.length) {
        return { sql: '', warnings: [] };
    }
    const model = buildModel(diagram, targetDatabaseType);
    return { sql: renderModel(model), warnings: model.warnings.list() };
};
