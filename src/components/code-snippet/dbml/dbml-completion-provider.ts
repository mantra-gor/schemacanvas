import type { Monaco } from '@monaco-editor/react';
import type { IDisposable, languages } from 'monaco-editor';

const TRIGGER_CHARACTERS = [' ', '[', ':', '.', '>', '<', '-'];

// Parts of DBML that a diagram has no place for
const NOT_IN_DIAGRAMS = new Set(['records', 'dep', 'diagramview', 'metadata']);

/**
 * Completions for DBML editors: keywords and settings where they are allowed,
 * and the tables and columns of the text itself. The parser behind them is
 * loaded with the first completion.
 */
export const registerDBMLCompletionProvider = (monaco: Monaco): IDisposable => {
    const provider: languages.CompletionItemProvider = {
        triggerCharacters: TRIGGER_CHARACTERS,
        provideCompletionItems: async (model, position) => {
            const {
                Compiler,
                DBMLCompletionItemProvider,
                Filepath,
                MemoryProjectLayout,
            } = await import('@dbml/parse');
            const layout = new MemoryProjectLayout();
            layout.setSource(
                Filepath.fromUri(model.uri.toString()),
                model.getValue()
            );
            const { suggestions } = new DBMLCompletionItemProvider(
                new Compiler(layout)
            ).provideCompletionItems(model, position);
            return {
                suggestions: suggestions.filter(
                    ({ label }) =>
                        !NOT_IN_DIAGRAMS.has(
                            (typeof label === 'string'
                                ? label
                                : label.label
                            ).toLowerCase()
                        )
                ),
            };
        },
    };
    return monaco.languages.registerCompletionItemProvider('dbml', provider);
};
