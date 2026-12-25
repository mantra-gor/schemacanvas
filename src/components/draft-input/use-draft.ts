import { useEffect, useRef, useState } from 'react';
import { useDebounce } from '@/hooks/use-debounce-v2';

/**
 * Local text for a field whose every change is saved and can be undone. Saving
 * per pause instead of per keystroke keeps one undo step per edit.
 */
export const useDraft = (
    value: string,
    onCommit: (value: string) => void,
    delay = 400
) => {
    const [draft, setDraft] = useState(value);
    const committedRef = useRef(value);

    useEffect(() => {
        if (committedRef.current !== value) {
            committedRef.current = value;
            setDraft(value);
        }
    }, [value]);

    const commit = (next: string) => {
        if (next !== committedRef.current) {
            committedRef.current = next;
            onCommit(next);
        }
    };
    const commitLater = useDebounce(commit, delay);

    const onChange = (next: string) => {
        setDraft(next);
        commitLater(next);
    };

    return {
        draft,
        onChange,
        onBlur: () => commit(draft),
        /** Saves this text now, in place of what is still being typed. */
        replace: (next: string) => {
            onChange(next);
            commit(next);
        },
    };
};
