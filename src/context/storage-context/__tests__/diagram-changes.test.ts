import { describe, expect, it } from 'vitest';
import type { Diagram } from '@/lib/domain/diagram';
import type { DiagramChanges } from '../diagram-changes';
import { applyDiagramChanges, mergeDiagramChanges } from '../diagram-changes';

const changes = (partial: Partial<DiagramChanges>): DiagramChanges => ({
    attributes: {},
    put: {},
    remove: {},
    ...partial,
});

const item = (id: string, name = id) => ({ id, name });

describe('mergeDiagramChanges', () => {
    it('keeps the newest version of an element', () => {
        const merged = mergeDiagramChanges(
            changes({
                attributes: { name: 'old' },
                put: { tables: [item('a', 'old'), item('b')] },
            }),
            changes({
                attributes: { name: 'new' },
                put: { tables: [item('a', 'new')] },
            })
        );

        expect(merged.attributes.name).toBe('new');
        expect(merged.put.tables).toEqual([item('a', 'new'), item('b')]);
    });

    it('lets the last of adding and removing win', () => {
        const put = changes({ put: { notes: [item('a')] } });
        const remove = changes({ remove: { notes: ['a'] } });

        expect(mergeDiagramChanges(put, remove)).toEqual(remove);
        expect(mergeDiagramChanges(remove, put)).toEqual(put);
    });
});

describe('applyDiagramChanges', () => {
    it('updates, adds and removes, and skips collections that were not read', () => {
        const diagram = {
            name: 'old',
            notes: [item('a'), item('b')],
        } as unknown as Diagram;

        const result = applyDiagramChanges(
            diagram,
            changes({
                attributes: { name: 'new' },
                put: {
                    notes: [item('b', 'changed'), item('c')],
                    tables: [item('t')],
                },
                remove: { notes: ['a'] },
            })
        );

        expect(result).toEqual({
            name: 'new',
            notes: [item('b', 'changed'), item('c')],
        });
    });
});
