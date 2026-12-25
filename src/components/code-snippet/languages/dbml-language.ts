import type { Monaco } from '@monaco-editor/react';
import { dataTypes } from '@/lib/data/data-types/data-types';

export const setupDBMLLanguage = (monaco: Monaco) => {
    // Every DBML editor calls this before mounting; register only once.
    if (
        monaco.languages
            .getLanguages()
            .some(({ id }: { id: string }) => id === 'dbml')
    ) {
        return;
    }

    monaco.languages.register({ id: 'dbml' });

    const dataTypesNames = dataTypes.map((dt) => dt.name);
    const datatypePattern = dataTypesNames.join('|');

    // Language configuration for auto-closing brackets, comments, etc.
    monaco.languages.setLanguageConfiguration('dbml', {
        brackets: [
            ['{', '}'],
            ['[', ']'],
            ['(', ')'],
        ],
        autoClosingPairs: [
            { open: '{', close: '}' },
            { open: '[', close: ']' },
            { open: '(', close: ')' },
            { open: '"', close: '"', notIn: ['string'] },
            { open: "'", close: "'", notIn: ['string'] },
            { open: '`', close: '`', notIn: ['string'] },
        ],
        surroundingPairs: [
            { open: '{', close: '}' },
            { open: '[', close: ']' },
            { open: '(', close: ')' },
            { open: '"', close: '"' },
            { open: "'", close: "'" },
            { open: '`', close: '`' },
        ],
        comments: {
            lineComment: '//',
        },
    });

    monaco.languages.setMonarchTokensProvider('dbml', {
        keywords: ['Table', 'Ref', 'Indexes', 'Note', 'Enum', 'enum'],
        datatypes: dataTypesNames,
        operators: ['>', '<', '-'],

        tokenizer: {
            root: [
                // Comments
                [/\/\/.*$/, 'comment'],

                // Keywords - case insensitive
                [
                    /\b([Tt][Aa][Bb][Ll][Ee]|[Ee][Nn][Uu][Mm]|[Rr][Ee][Ff]|[Ii][Nn][Dd][Ee][Xx][Ee][Ss]|[Nn][Oo][Tt][Ee])\b/,
                    'keyword',
                ],

                // Annotations in brackets
                [/\[.*?\]/, 'annotation'],

                // Strings
                [/'''/, 'string', '@tripleQuoteString'],
                [/"([^"\\]|\\.)*$/, 'string.invalid'], // non-terminated string
                [/'([^'\\]|\\.)*$/, 'string.invalid'], // non-terminated string
                [/"/, 'string', '@string_double'],
                [/'/, 'string', '@string_single'],
                [/`.*?`/, 'string'],

                // Delimiters and operators
                [/[{}()]/, 'delimiter'],
                [/[<>-]/, 'operator'],
                [/:/, 'delimiter'],

                // Data types
                [new RegExp(`\\b(${datatypePattern})\\b`, 'i'), 'type'],

                // Numbers
                [/\d+/, 'number'],

                // Identifiers
                [/[a-zA-Z_]\w*/, 'identifier'],
            ],

            string_double: [
                [/[^\\"]+/, 'string'],
                [/\\./, 'string.escape'],
                [/"/, 'string', '@pop'],
            ],

            string_single: [
                [/[^\\']+/, 'string'],
                [/\\./, 'string.escape'],
                [/'/, 'string', '@pop'],
            ],

            tripleQuoteString: [
                [/[^']+/, 'string'],
                [/'''/, 'string', '@pop'],
                [/'/, 'string'],
            ],
        },
    });
};
