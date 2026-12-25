import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
    Popover,
    PopoverAnchor,
    PopoverContent,
} from '@/components/popover/popover';
import { Textarea } from '@/components/textarea/textarea';

export interface NoteFieldProps {
    content: string;
    /** The line of the note in the list. */
    anchor: Element;
    onChange: (content: string) => void;
    onClose: () => void;
}

/** Edits the text of a note, which can have several lines, beside its line. */
export const NoteField: React.FC<NoteFieldProps> = ({
    content,
    anchor,
    onChange,
    onClose,
}) => {
    const { t } = useTranslation();
    const anchorRef = useRef(anchor);
    const fieldRef = useRef<HTMLTextAreaElement>(null);

    return (
        <Popover
            open
            onOpenChange={() => {
                const newContent = fieldRef.current?.value.trim() ?? content;
                if (newContent !== content) onChange(newContent);
                onClose();
            }}
        >
            <PopoverAnchor virtualRef={anchorRef} />
            <PopoverContent
                align="start"
                collisionPadding={8}
                className="p-2"
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    const field = fieldRef.current;
                    field?.focus();
                    field?.setSelectionRange(
                        field.value.length,
                        field.value.length
                    );
                }}
                onCloseAutoFocus={(event) => event.preventDefault()}
            >
                <Textarea
                    ref={fieldRef}
                    defaultValue={content}
                    rows={5}
                    aria-label={t(
                        'side_panel.notes_section.note.note_actions.edit_content'
                    )}
                    className="resize-none max-md:text-base"
                />
            </PopoverContent>
        </Popover>
    );
};
