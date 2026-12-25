import type { Monaco } from '@monaco-editor/react';
import type { languages } from 'monaco-editor';
import { describe, expect, it, vi } from 'vitest';
import { registerDBMLCompletionProvider } from '../dbml-completion-provider';

const dispose = vi.fn();

const register = () => {
    const registered: [string, languages.CompletionItemProvider][] = [];
    const monaco = {
        languages: {
            registerCompletionItemProvider: (
                language: string,
                provider: languages.CompletionItemProvider
            ) => {
                registered.push([language, provider]);
                return { dispose };
            },
        },
    } as unknown as Monaco;
    const disposable = registerDBMLCompletionProvider(monaco);
    return { disposable, registered };
};

/** The labels offered where the text has a `|` */
const complete = async (textWithCursor: string): Promise<string[]> => {
    const offset = textWithCursor.indexOf('|');
    const text = textWithCursor.replace('|', '');
    const before = text.slice(0, offset).split('\n');
    const model = {
        uri: { toString: () => 'inmemory://model/1' },
        getValue: () => text,
        getOffsetAt: () => offset,
    };
    const [[, provider]] = register().registered;
    const result = await provider.provideCompletionItems(
        model as never,
        {
            lineNumber: before.length,
            column: before.at(-1)!.length + 1,
        } as never,
        {} as never,
        {} as never
    );
    return result!.suggestions.map(({ label }) =>
        typeof label === 'string' ? label : label.label
    );
};

const TABLES = `Table users {
  id int [pk]
  email text
}

Table orders {
  id int [pk]
  user_id int
}
`;

describe('completions in DBML', () => {
    it('is registered for the language and can be removed', () => {
        const { disposable, registered } = register();
        expect(registered.map(([language]) => language)).toEqual(['dbml']);
        disposable.dispose();
        expect(dispose).toHaveBeenCalledOnce();
    });

    it('offers tables and columns of the text', async () => {
        const tables = await complete(`${TABLES}\nRef: |`);
        expect(tables).toEqual(expect.arrayContaining(['users', 'orders']));
        const columns = await complete(`${TABLES}\nRef: users.|`);
        expect(columns).toEqual(expect.arrayContaining(['id', 'email']));
        expect(columns).not.toContain('user_id');
    });

    it('offers settings where they are allowed', async () => {
        const settings = await complete('Table users {\n  id int [|]\n}');
        expect(settings.map((label) => label.toLowerCase())).toEqual(
            expect.arrayContaining(['primary key', 'unique'])
        );
    });

    it('offers no element that a diagram has no place for', async () => {
        const elements = (await complete('|')).map((label) =>
            label.toLowerCase()
        );
        expect(elements).toEqual(
            expect.arrayContaining(['table', 'enum', 'ref'])
        );
        expect(elements).not.toEqual(
            expect.arrayContaining([
                expect.stringMatching(/^(records|dep|diagramview|metadata)$/),
            ])
        );
    });
});
