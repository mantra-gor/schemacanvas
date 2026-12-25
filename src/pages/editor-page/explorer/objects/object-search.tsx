import React, { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/input/input';
import {
    keyboardShortcutsForOS,
    KeyboardShortcutAction,
} from '@/context/keyboard-shortcuts-context/keyboard-shortcuts';
import { useLayout } from '@/hooks/use-layout';
import { LineButton } from './line-button';

export interface ObjectSearchProps {
    value: string;
    onChange: (value: string) => void;
    /** The keyboard goes on to the list. */
    onArrowDown: () => void;
    onEnter: () => void;
}

// The field is gone while the list is closed. It must not take the focus for
// a request that it has answered before.
let answeredRequests = 0;

export const ObjectSearch: React.FC<ObjectSearchProps> = ({
    value,
    onChange,
    onArrowDown,
    onEnter,
}) => {
    const { t } = useTranslation();
    const { searchRequests } = useLayout();
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const isNew = searchRequests > answeredRequests;
        answeredRequests = searchRequests;
        if (isNew) {
            inputRef.current?.focus();
            inputRef.current?.select();
        }
    }, [searchRequests]);

    const clear = () => {
        onChange('');
        inputRef.current?.focus();
    };

    return (
        <div className="relative min-w-0 flex-1">
            <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
                ref={inputRef}
                value={value}
                placeholder={t('explorer.search')}
                aria-label={t('explorer.search')}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
                className="h-8 px-8 max-md:h-10 md:text-[13px]"
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return;
                    if (event.key === 'Escape' && value) {
                        // Escape would also close the sheet on a phone
                        event.stopPropagation();
                        clear();
                    } else if (event.key === 'ArrowDown') {
                        event.preventDefault();
                        onArrowDown();
                    } else if (event.key === 'Enter' && value) {
                        onEnter();
                    }
                }}
            />
            {value ? (
                <LineButton
                    icon={X}
                    label={t('explorer.clear_search')}
                    className="absolute top-1/2 right-0.5 -translate-y-1/2 [&_svg]:size-3.5"
                    onClick={clear}
                />
            ) : (
                <kbd
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 font-mono text-2xs text-muted-foreground max-md:hidden"
                >
                    {
                        keyboardShortcutsForOS[
                            KeyboardShortcutAction.TOGGLE_FILTER
                        ].keyCombinationLabel
                    }
                </kbd>
            )}
        </div>
    );
};
