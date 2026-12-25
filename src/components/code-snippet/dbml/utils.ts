import type { DBMLError } from '@/lib/dbml/dbml-import/dbml-import-error';
import type * as monaco from 'monaco-editor';
import { themeColor } from '@/lib/theme/theme-color';

// Value of monaco.editor.OverviewRulerLane.Right. Inlined because a runtime
// import of Monaco here would pull the editor into the startup bundle.
const OVERVIEW_RULER_LANE_RIGHT = 4;

export const highlightErrorLine = ({
    error,
    model,
    editorDecorationsCollection,
}: {
    error: DBMLError;
    model?: monaco.editor.ITextModel | null;
    editorDecorationsCollection:
        | monaco.editor.IEditorDecorationsCollection
        | undefined;
}) => {
    if (!model) return;
    if (!editorDecorationsCollection) return;

    const color = themeColor('danger');
    const decorations = [
        {
            range: {
                startLineNumber: error.line,
                startColumn: 1,
                endLineNumber: error.line,
                endColumn: model.getLineMaxColumn(error.line),
            },
            options: {
                isWholeLine: true,
                className: 'dbml-error-line',
                glyphMarginClassName: 'dbml-error-glyph',
                hoverMessage: { value: error.message },
                overviewRuler: {
                    color,
                    position: OVERVIEW_RULER_LANE_RIGHT,
                    darkColor: color,
                },
            },
        },
    ];

    editorDecorationsCollection?.set(decorations);
};

export const clearErrorHighlight = (
    editorDecorationsCollection:
        | monaco.editor.IEditorDecorationsCollection
        | undefined
) => {
    if (editorDecorationsCollection) {
        editorDecorationsCollection.clear();
    }
};
