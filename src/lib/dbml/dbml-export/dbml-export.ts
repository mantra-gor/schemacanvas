import type { Diagram } from '@/lib/domain/diagram';
import {
    describeDBMLOmissions,
    prepareForDBML,
    writeDBML,
} from './dbml-writer';

export { describeDBMLOmissions };

export interface DBMLExportResult {
    /** Every relationship as a `Ref` of its own */
    standardDbml: string;
    /** Relationships in the line of their column where that is possible */
    inlineDbml: string;
    error?: string;
}

export const generateDBMLFromDiagram = (diagram: Diagram): DBMLExportResult => {
    try {
        const prepared = prepareForDBML(diagram);
        return {
            standardDbml: writeDBML(prepared, { inline: false }),
            inlineDbml: writeDBML(prepared, { inline: true }),
        };
    } catch (error) {
        console.error('Error during DBML generation:', error);
        const message = error instanceof Error ? error.message : String(error);
        const text = `// Error generating DBML: ${message}`;
        return { standardDbml: text, inlineDbml: text, error: message };
    }
};

/** DBML of a diagram, for menus and downloads */
export const exportDiagramDBML = (
    diagram: Diagram,
    { inline = false }: { inline?: boolean } = {}
): { dbml: string; error?: string; warnings: string[] } => {
    const result = generateDBMLFromDiagram(diagram);
    return {
        dbml: inline ? result.inlineDbml : result.standardDbml,
        error: result.error,
        warnings: describeDBMLOmissions(diagram),
    };
};
