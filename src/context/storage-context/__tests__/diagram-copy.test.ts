import { describe, expect, it } from 'vitest';
import { createSampleDiagram } from '@/context/diagram-context/__tests__/sample-diagram';
import { diagramCollectionNames } from '../diagram-changes';
import { copyDiagram } from '../diagram-copy';

describe('copyDiagram', () => {
    const source = createSampleDiagram();
    const { diagram, filter } = copyDiagram(
        source,
        { tableIds: ['users', 'gone'], schemaIds: ['public'] },
        'Shop (Copy)'
    );
    const [users, orders] = diagram.tables!;

    it('copies every collection under new ids', () => {
        expect(diagram.name).toBe('Shop (Copy)');
        expect(diagram.id).not.toBe(source.id);
        for (const name of diagramCollectionNames) {
            const sourceIds = source[name]!.map(({ id }) => id);
            const copyIds = diagram[name]!.map(({ id }) => id);
            expect(new Set([...sourceIds, ...copyIds]).size).toBe(
                sourceIds.length * 2
            );
        }
    });

    it('points references at the copies', () => {
        expect(users.parentAreaId).toBe(diagram.areas![0].id);
        expect(diagram.relationships![0]).toMatchObject({
            sourceTableId: orders.id,
            targetTableId: users.id,
            onDelete: 'cascade',
        });
        expect(filter).toEqual({
            tableIds: [users.id],
            schemaIds: ['public'],
        });
    });
});
