import React, { useMemo, useState } from 'react';
import {
    CodeSnippet,
    type CodeSnippetProps,
} from '@/components/code-snippet/code-snippet';

/** Width at the right edge that the copy button needs */
const COPY_BUTTON_WIDTH = 40;

/** A command to copy. All of it is in view, however narrow the dialog is. */
export const StepCode: React.FC<{ code: string }> = ({ code }) => {
    const [height, setHeight] = useState(60);
    const editorProps = useMemo<CodeSnippetProps['editorProps']>(
        () => ({
            options: {
                wordWrap: 'on',
                lineNumbers: 'off',
                folding: false,
                lineDecorationsWidth: 12,
                renderLineHighlight: 'none',
                scrollbar: { verticalScrollbarSize: COPY_BUTTON_WIDTH },
                padding: { top: 8, bottom: 8 },
            },
            // How many lines a command needs depends on the width of the dialog
            onMount: (editor) => {
                const fit = () => setHeight(editor.getContentHeight() + 2);
                editor.onDidContentSizeChange(fit);
                fit();
            },
        }),
        []
    );

    return (
        <div style={{ height }}>
            <CodeSnippet
                className="h-full"
                code={code}
                language="shell"
                editorProps={editorProps}
            />
        </div>
    );
};
