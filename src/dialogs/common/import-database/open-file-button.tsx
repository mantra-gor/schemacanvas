import React, { useRef } from 'react';
import { FileUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';

export interface OpenFileButtonProps {
    onFile: (file: File) => void;
}

export const OpenFileButton: React.FC<OpenFileButtonProps> = ({ onFile }) => {
    const { t } = useTranslation();
    const inputRef = useRef<HTMLInputElement>(null);

    return (
        <>
            <Button
                type="button"
                variant="outline"
                size="sm"
                className="max-sm:h-10"
                onClick={() => inputRef.current?.click()}
            >
                <FileUp />
                {t('new_diagram_dialog.import_database.open_file')}
            </Button>
            <input
                ref={inputRef}
                type="file"
                className="hidden"
                accept=".sql,.ddl,.dbml,.json,.csv,.txt"
                onChange={({ target }) => {
                    const file = target.files?.[0];
                    // So that the same file can be chosen again
                    target.value = '';
                    if (file) onFile(file);
                }}
            />
        </>
    );
};
