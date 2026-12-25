import type { Diagram } from '@/lib/domain/diagram';
import { downloadTextFile } from '@/lib/download';
import { exportDiagramDBML } from './dbml-export';

export interface DBMLDownloadResult {
    downloaded: boolean;
    error?: string;
    warnings: string[];
}

/** Saves the diagram as `<name>.dbml`; callers report error and warnings */
export const downloadDiagramDBML = (
    diagram: Diagram,
    options: { inline?: boolean } = {}
): DBMLDownloadResult => {
    let result: ReturnType<typeof exportDiagramDBML>;
    try {
        result = exportDiagramDBML(diagram, options);
    } catch (error) {
        return {
            downloaded: false,
            error: error instanceof Error ? error.message : String(error),
            warnings: [],
        };
    }

    if (result.error || !result.dbml.trim()) {
        return {
            downloaded: false,
            error: result.error ?? 'The diagram has no tables to export.',
            warnings: result.warnings,
        };
    }

    downloadTextFile({
        content: result.dbml,
        fileName: `${diagram.name}.dbml`,
        mimeType: 'text/plain',
    });
    return { downloaded: true, warnings: result.warnings };
};
