import React, { useState } from 'react';
import type { InspectedObject } from '@/context/layout-context/layout-context';
import { useDiagram } from '@/hooks/use-diagram';
import { useLayout } from '@/hooks/use-layout';
import { AreaInspector } from './area/area-inspector';
import { CustomTypeInspector } from './custom-type/custom-type-inspector';
import { DependencyInspector } from './dependency/dependency-inspector';
import { NoteInspector } from './note/note-inspector';
import { DiagramOverview } from './overview/diagram-overview';
import { RelationshipInspector } from './relationship/relationship-inspector';
import type { TableTab } from './table/table-inspector';
import { TableInspector } from './table/table-inspector';

/**
 * The panel on the right: everything about what is selected, and about the
 * diagram when that is nothing, or something that was deleted meanwhile.
 */
export const Inspector: React.FC = () => {
    const { inspected } = useLayout();
    const { tables, relationships, dependencies, areas, notes, customTypes } =
        useDiagram();
    const [tableTab, setTableTab] = useState<TableTab>('columns');

    const find = <T extends { id: string }>(
        kind: InspectedObject['kind'],
        objects: T[]
    ): T | undefined =>
        inspected?.kind === kind
            ? objects.find(({ id }) => id === inspected.id)
            : undefined;

    const table = find('table', tables);
    if (table) {
        return (
            <TableInspector
                key={table.id}
                table={table}
                lastTab={tableTab}
                onTabChange={setTableTab}
            />
        );
    }

    const relationship = find('relationship', relationships);
    if (relationship) {
        return (
            <RelationshipInspector
                key={relationship.id}
                relationship={relationship}
            />
        );
    }

    const dependency = find('dependency', dependencies);
    if (dependency) return <DependencyInspector dependency={dependency} />;

    const area = find('area', areas);
    if (area) return <AreaInspector key={area.id} area={area} />;

    const note = find('note', notes);
    if (note) return <NoteInspector key={note.id} note={note} />;

    const customType = find('customType', customTypes);
    if (customType) {
        return (
            <CustomTypeInspector key={customType.id} customType={customType} />
        );
    }

    return <DiagramOverview />;
};
