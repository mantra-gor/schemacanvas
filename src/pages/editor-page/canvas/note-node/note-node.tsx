import React, { useCallback, useState, useRef } from 'react';
import { NodeResizer, type NodeProps, type Node } from '@xyflow/react';
import { Pencil, Trash2 } from 'lucide-react';
import type { Note } from '@/lib/domain/note';
import { useDiagram } from '@/hooks/use-diagram';
import { useClickAway, useKeyPressEvent } from 'react-use';
import { ColorPicker } from '@/components/color-picker/color-picker';
import { cn } from '@/lib/utils';
import { useDraft } from '@/components/draft-input/use-draft';
import { useCanvas } from '@/hooks/use-canvas';
import type { CanvasEvent } from '@/context/canvas-context/canvas-context';
import { useTranslation } from 'react-i18next';
import { resizeHandle, selectedFrame } from '../node-styles';
import { ToolButton } from '../tools/tool-button';
import { NoteMarkdown } from './note-markdown';

export interface NoteNodeProps extends NodeProps {
    data: {
        note: Note;
    };
}

export type NoteNodeType = Node<{ note: Note }, 'note'>;

/** The colour of a note as a tint of the card, so that text stays readable. */
const tint = (color: string, percent: number) =>
    `color-mix(in srgb, ${color} ${percent}%, var(--color-card))`;

export const NoteNode: React.FC<NoteNodeProps> = ({
    data,
    selected,
    dragging,
}) => {
    const { note } = data;
    const { updateNote, removeNote, readonly } = useDiagram();
    const [editMode, setEditMode] = useState(false);
    // Saved while typing: a note that is scrolled out of view is not rendered
    // any more, and then there is no click or key that ends the edit.
    const {
        draft: content,
        onChange: setContent,
        replace: replaceContent,
    } = useDraft(note.content, (content) => updateNote(note.id, { content }));
    const contentBeforeEditRef = useRef(note.content);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const { events } = useCanvas();
    const { t } = useTranslation();

    const focused = !!selected && !dragging;

    const startEdit = useCallback(() => {
        contentBeforeEditRef.current = note.content;
        setEditMode(true);
    }, [note.content]);

    const saveContent = () => {
        if (!editMode) return;
        replaceContent(content.trim());
        setEditMode(false);
    };

    const abortEdit = () => {
        if (!editMode) return;
        replaceContent(contentBeforeEditRef.current);
        setEditMode(false);
    };

    const enterEditMode = (e: React.MouseEvent) => {
        e.stopPropagation();
        startEdit();
    };

    useClickAway(textareaRef, saveContent);
    useKeyPressEvent('Escape', abortEdit);

    events.useSubscription((event: CanvasEvent) => {
        if (event.action === 'pan_click') {
            saveContent();
        } else if (
            event.action === 'edit_note' &&
            event.data.noteId === note.id &&
            !readonly
        ) {
            startEdit();
        }
    });

    // Focus textarea when entering edit mode
    React.useEffect(() => {
        if (textareaRef.current && editMode) {
            textareaRef.current.focus();
        }
    }, [editMode]);

    return (
        <div
            className={cn(
                'group/note relative h-full rounded-lg border p-3 text-sm leading-relaxed text-foreground',
                selected ? selectedFrame : 'shadow-md shadow-overlay/10'
            )}
            style={{
                backgroundColor: tint(note.color, 18),
                borderColor: selected ? undefined : tint(note.color, 60),
            }}
            onDoubleClick={readonly ? undefined : enterEditMode}
        >
            {focused && !readonly ? (
                <NodeResizer
                    minWidth={200}
                    minHeight={150}
                    isVisible
                    lineClassName="border-4 border-transparent"
                    handleClassName={resizeHandle}
                />
            ) : null}

            {editMode ? (
                <textarea
                    ref={textareaRef}
                    className="nodrag size-full resize-none overflow-auto bg-transparent outline-hidden placeholder:text-muted-foreground"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            saveContent();
                        }
                    }}
                    autoFocus
                    aria-label={t('canvas.edit_note')}
                    placeholder={t('canvas.note_placeholder')}
                />
            ) : (
                <div className="h-full overflow-auto wrap-break-word">
                    {note.content ? (
                        <NoteMarkdown>{note.content}</NoteMarkdown>
                    ) : (
                        <p className="text-muted-foreground">
                            {t('canvas.empty_note')}
                        </p>
                    )}
                </div>
            )}

            {!editMode && !readonly ? (
                <div
                    className={cn(
                        'absolute top-2 right-2 hidden items-center gap-1 rounded-md border bg-card p-0.5 shadow-md shadow-overlay/10 group-hover/note:flex',
                        // There is no hovering on touch screens
                        selected && 'pointer-coarse:flex'
                    )}
                >
                    <ToolButton
                        label={t('canvas.edit_note')}
                        className="size-7 rounded-sm [&_svg]:size-3.5"
                        onClick={enterEditMode}
                    >
                        <Pencil />
                    </ToolButton>
                    <ColorPicker
                        color={note.color}
                        onChange={(color) => updateNote(note.id, { color })}
                    />
                    <ToolButton
                        label={t('canvas.delete_note')}
                        className="size-7 rounded-sm text-danger hover:bg-danger/10 hover:text-danger [&_svg]:size-3.5"
                        onClick={(e) => {
                            e.stopPropagation();
                            removeNote(note.id);
                        }}
                    >
                        <Trash2 />
                    </ToolButton>
                </div>
            ) : null}
        </div>
    );
};

NoteNode.displayName = 'NoteNode';
