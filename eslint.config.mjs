import { fixupConfigRules } from '@eslint/compat';
import reactRefresh from 'eslint-plugin-react-refresh';
import tailwindcss from 'eslint-plugin-tailwindcss';
import globals from 'globals';
import tsParser from '@typescript-eslint/parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import js from '@eslint/js';
import { FlatCompat } from '@eslint/eslintrc';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const compat = new FlatCompat({
    baseDirectory: __dirname,
    recommendedConfig: js.configs.recommended,
    allConfig: js.configs.all,
});

export default [
    {
        ignores: ['**/dist', 'dev-diagrams'],
    },
    ...fixupConfigRules(
        compat.extends(
            'eslint:recommended',
            'plugin:react/recommended',
            'plugin:@typescript-eslint/recommended',
            'plugin:react-hooks/recommended',
            'plugin:prettier/recommended'
        )
    ),
    tailwindcss.configs.recommended,
    {
        files: tailwindcss.configs.recommended.files,
        rules: {
            'tailwindcss/no-custom-classname': [
                'warn',
                {
                    // Classes of React Flow and of globals.css for it. "inputs"
                    // is the parameter of cn(), which the rule reads as a class
                    whitelist: [
                        'react-flow.*',
                        'nodrag',
                        'nodes-animated',
                        'inputs',
                    ],
                },
            ],
        },
    },
    {
        plugins: {
            'react-refresh': reactRefresh,
        },

        languageOptions: {
            globals: {
                ...globals.browser,
            },

            parser: tsParser,
        },

        settings: {
            react: {
                version: 'detect',
            },
            tailwindcss: {
                cssConfigPath: path.join(__dirname, 'src/globals.css'),
            },
        },

        rules: {
            '@typescript-eslint/consistent-type-imports': 'error',

            'react-refresh/only-export-components': [
                'warn',
                {
                    allowConstantExport: true,
                },
            ],

            'react/no-unescaped-entities': 'off',
            'react/prop-types': 'off',
            '@typescript-eslint/no-empty-object-type': 'off',
        },
    },
];
