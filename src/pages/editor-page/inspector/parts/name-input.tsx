import React, { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/input/input';

export interface NameInputProps extends Omit<
    React.ComponentPropsWithoutRef<typeof Input>,
    'value' | 'onChange' | 'onBlur' | 'onKeyDown'
> {
    value: string;
    /** Called with a new name that is neither empty nor taken. */
    onCommit: (value: string) => void;
    takenNames?: string[];
}

/**
 * A field for a name. Enter or leaving the field saves it, Escape brings the
 * old name back.
 */
export const NameInput: React.FC<NameInputProps> = ({
    value,
    onCommit,
    takenNames = [],
    ...props
}) => {
    const [draft, setDraft] = useState(value);
    const isCancelledRef = useRef(false);

    useEffect(() => setDraft(value), [value]);

    const finish = () => {
        const name = draft.trim();
        const isNew = name && name !== value && !takenNames.includes(name);
        if (isNew && !isCancelledRef.current) {
            onCommit(name);
        } else {
            setDraft(value);
        }
        isCancelledRef.current = false;
    };

    return (
        <Input
            type="text"
            title={value}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={finish}
            onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === 'Enter') {
                    e.currentTarget.blur();
                } else if (e.key === 'Escape') {
                    e.stopPropagation();
                    isCancelledRef.current = true;
                    e.currentTarget.blur();
                }
            }}
            {...props}
        />
    );
};
