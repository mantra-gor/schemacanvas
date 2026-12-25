import React from 'react';
import { DBMLEditor } from './dbml-editor';

export interface CodeTabProps {}

export const CodeTab: React.FC<CodeTabProps> = () => {
    return (
        <section
            className="flex flex-1 flex-col overflow-hidden px-2"
            data-vaul-no-drag
        >
            <div className="flex flex-1 flex-col overflow-hidden">
                <DBMLEditor />
            </div>
        </section>
    );
};
