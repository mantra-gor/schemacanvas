import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/input/input';

export interface RenameFieldProps {
    name: string;
    /** Only called with a new name. */
    onRename: (name: string) => void;
    /** `isByKeyboard`: the focus was not moved elsewhere by a click. */
    onClose: (isByKeyboard: boolean) => void;
}

/** Takes the place of the name while an object is renamed. */
export const RenameField: React.FC<RenameFieldProps> = ({
    name,
    onRename,
    onClose,
}) => {
    const { t } = useTranslation();
    const [draft, setDraft] = useState(name);
    const inputRef = useRef<HTMLInputElement>(null);
    // Closing the field also blurs it, which must not finish it twice
    const isDoneRef = useRef(false);

    useEffect(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
    }, []);

    const finish = ({
        isSaved,
        isByKeyboard,
    }: {
        isSaved: boolean;
        isByKeyboard: boolean;
    }) => {
        if (isDoneRef.current) return;
        isDoneRef.current = true;
        const newName = draft.trim();
        if (isSaved && newName && newName !== name) onRename(newName);
        onClose(isByKeyboard);
    };

    return (
        <Input
            ref={inputRef}
            value={draft}
            aria-label={t('side_panel.name')}
            placeholder={name}
            className="h-6 min-w-0 flex-1 rounded-sm px-1.5 text-foreground max-md:h-8 md:text-[13px]"
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => finish({ isSaved: true, isByKeyboard: false })}
            onKeyDown={(event) => {
                // The keys are meant for the text, not for the list
                event.stopPropagation();
                if (event.nativeEvent.isComposing) return;
                if (event.key === 'Enter') {
                    finish({ isSaved: true, isByKeyboard: true });
                } else if (event.key === 'Escape') {
                    finish({ isSaved: false, isByKeyboard: true });
                }
            }}
        />
    );
};
