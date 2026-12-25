import type { ObjectKind } from '@/components/object-chip/object-icons';
import type { SectionId } from './object-tree';

interface SectionTexts {
    /** What the plus sign adds. */
    kind: ObjectKind;
    title: string;
    add: string;
    empty: string;
}

export const sectionTexts: Record<SectionId, SectionTexts> = {
    tables: {
        kind: 'table',
        title: 'side_panel.tables_section.tables',
        add: 'side_panel.tables_section.add_table',
        empty: 'side_panel.tables_section.empty_state.title',
    },
    views: {
        kind: 'view',
        title: 'explorer.views',
        add: 'side_panel.tables_section.add_view',
        empty: 'explorer.no_views',
    },
    relationships: {
        kind: 'relationship',
        title: 'side_panel.refs_section.relationships',
        add: 'side_panel.refs_section.add_relationship',
        empty: 'side_panel.refs_section.empty_state.title',
    },
    areas: {
        kind: 'area',
        title: 'side_panel.visuals_section.tabs.areas',
        add: 'side_panel.areas_section.add_area',
        empty: 'side_panel.areas_section.empty_state.title',
    },
    notes: {
        kind: 'note',
        title: 'side_panel.visuals_section.tabs.notes',
        add: 'side_panel.notes_section.add_note',
        empty: 'side_panel.notes_section.empty_state.title',
    },
    customTypes: {
        kind: 'customType',
        title: 'side_panel.custom_types_section.custom_types',
        add: 'side_panel.custom_types_section.new_type',
        empty: 'side_panel.custom_types_section.empty_state.title',
    },
};
