import React from 'react';
import { useTranslation } from 'react-i18next';
import {
    CodeSnippet,
    type CodeSnippetProps,
} from '@/components/code-snippet/code-snippet';
import { setupDBMLLanguage } from '@/components/code-snippet/languages/dbml-language';

const EXAMPLE = `Table users {
  id int [pk]
  username varchar
  email varchar
}

Table posts {
  id int [pk]
  user_id int [ref: > users.id]
  title varchar
  content text
}`;

const EDITOR_PROPS: CodeSnippetProps['editorProps'] = {
    beforeMount: setupDBMLLanguage,
    options: { padding: { top: 10, bottom: 10 } },
};

export const DBMLInstructions: React.FC = () => {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col gap-4 text-sm">
            <p>{t('new_diagram_dialog.import_database.dbml_step')}</p>
            <div>
                <h4 className="mb-1.5 text-2xs font-medium tracking-wide text-muted-foreground uppercase">
                    {t('new_diagram_dialog.import_database.dbml_example')}
                </h4>
                <CodeSnippet
                    className="h-66"
                    allowCopy={false}
                    editorProps={EDITOR_PROPS}
                    code={EXAMPLE}
                    language="dbml"
                />
            </div>
        </div>
    );
};
