import React from 'react';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ColorSwatches } from '@/components/color-picker/color-swatches';
import { DraftTextarea } from '@/components/draft-input/draft-input';
import { ObjectChip } from '@/components/object-chip/object-chip';
import { useDiagram } from '@/hooks/use-diagram';
import { useFocusOn } from '@/hooks/use-focus-on';
import type { Note } from '@/lib/domain/note';
import { headerChip, panelTextarea } from '../parts/styles';
import { InspectorHeader } from '../parts/inspector-header';
import { InspectorBody, Section } from '../parts/inspector-layout';

export interface NoteInspectorProps {
    note: Note;
}

/** The text and the colour of a note. */
export const NoteInspector: React.FC<NoteInspectorProps> = ({ note }) => {
    const { t } = useTranslation();
    const { readonly, updateNote, removeNote } = useDiagram();
    const { focusOnNote } = useFocusOn();
    const firstLine = note.content.trim().split('\n')[0];

    return (
        <>
            <InspectorHeader
                icon={
                    <ObjectChip
                        kind="note"
                        color={note.color}
                        className={headerChip}
                    />
                }
                kind={t('add_objects.note')}
                name={
                    firstLine || t('side_panel.notes_section.note.empty_note')
                }
                onShowOnCanvas={() => focusOnNote(note.id)}
                menu={
                    readonly
                        ? []
                        : [
                              {
                                  type: 'action',
                                  label: t(
                                      'side_panel.notes_section.note.note_actions.delete_note'
                                  ),
                                  icon: Trash2,
                                  onSelect: () => void removeNote(note.id),
                                  destructive: true,
                              },
                          ]
                }
            />
            <InspectorBody>
                <Section title={t('inspector.text')}>
                    <DraftTextarea
                        aria-label={t('inspector.text')}
                        value={note.content}
                        onCommit={(content) => updateNote(note.id, { content })}
                        placeholder={t('inspector.note_placeholder')}
                        readOnly={readonly}
                        className={`${panelTextarea} min-h-40`}
                    />
                </Section>
                <Section title={t('canvas_context_menu.color')}>
                    <ColorSwatches
                        color={note.color}
                        onChange={(color) => updateNote(note.id, { color })}
                        disabled={readonly}
                    />
                </Section>
            </InspectorBody>
        </>
    );
};
