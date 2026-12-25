import { useTranslation } from 'react-i18next';
import {
    objectIcons,
    type ObjectKind,
} from '@/components/object-chip/object-icons';
import { useAddObjects } from '@/hooks/use-add-objects';
import { useDiagram } from '@/hooks/use-diagram';
import type { AddChoice } from './add-button';
import type { SectionId } from './object-tree';
import { sectionTexts } from './section-texts';

/** What can be added to each section. Nothing if the diagram is read-only. */
export const useAddChoices = () => {
    const { t } = useTranslation();
    const { tables, readonly } = useDiagram();
    const add = useAddObjects();
    const addByKind: Record<ObjectKind, () => unknown> = {
        table: add.addTable,
        view: add.addView,
        relationship: add.addRelationship,
        dependency: add.addDependency,
        area: add.addArea,
        note: add.addNote,
        customType: add.addCustomType,
    };
    const toChoice = (kind: ObjectKind, text: string): AddChoice => ({
        icon: objectIcons[kind],
        label: t(text),
        add: addByKind[kind],
    });

    return (id: SectionId): AddChoice[] => {
        if (readonly) return [];
        const choices = [toChoice(sectionTexts[id].kind, sectionTexts[id].add)];
        // What views depend on is in the same section
        if (id === 'relationships' && tables.some(({ isView }) => isView)) {
            choices.push(
                toChoice('dependency', 'side_panel.refs_section.add_dependency')
            );
        }
        return choices;
    };
};
