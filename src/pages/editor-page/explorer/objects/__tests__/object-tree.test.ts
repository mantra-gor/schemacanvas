import { describe, expect, it } from 'vitest';
import {
    createSampleDiagram,
    sampleTable,
} from '@/context/diagram-context/__tests__/sample-diagram';
import type { Area } from '@/lib/domain/area';
import { DatabaseType } from '@/lib/domain/database-type';
import {
    buildObjectTree,
    getHiddenTableIds,
    type ObjectTreeOptions,
    type SectionId,
} from '../object-tree';

const area = (id: string, attributes: Partial<Area> = {}): Area => ({
    id,
    name: id,
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    color: 'var(--color-tag-1)',
    ...attributes,
});

const setup = (options: Partial<ObjectTreeOptions> = {}) => {
    const diagram = createSampleDiagram();
    const sections = buildObjectTree({
        tables: diagram.tables!,
        relationships: diagram.relationships!,
        dependencies: diagram.dependencies!,
        areas: diagram.areas!,
        notes: diagram.notes!,
        customTypes: diagram.customTypes!,
        databaseType: diagram.databaseType,
        hiddenTableIds: new Set(),
        search: '',
        sort: 'custom',
        grouping: 'none',
        ...options,
    });
    const section = (id: SectionId) => sections.find((s) => s.id === id)!;
    return {
        sections,
        section,
        rows: (id: SectionId) => section(id).groups.flatMap(({ rows }) => rows),
        names: (id: SectionId) =>
            section(id).groups.flatMap(({ rows }) =>
                rows.map(({ name }) => name)
            ),
        /** Group name and what is in it */
        groups: (id: SectionId) =>
            section(id).groups.map(({ name, rows }) => [
                name,
                rows.map((row) => row.name),
            ]),
    };
};

describe('buildObjectTree', () => {
    it('lists every object of the diagram in its section', () => {
        const { sections, rows } = setup();

        expect(sections.map(({ id, count }) => [id, count])).toEqual([
            ['tables', 3],
            ['views', 0],
            ['relationships', 2],
            ['areas', 1],
            ['notes', 1],
            ['customTypes', 1],
        ]);
        expect(rows('relationships')).toMatchObject([
            {
                kind: 'relationship',
                name: 'orders.orders_ref',
                detail: '→ users',
                constraintName: 'orders_user_fk',
            },
            { kind: 'dependency', name: 'logs → users' },
        ]);
        expect(rows('areas')[0].count).toBe(1);
        expect(rows('customTypes')[0].count).toBe(2);
    });

    it('has no section for custom types if the database has none', () => {
        const { sections } = setup({ customTypes: undefined });

        expect(sections.map(({ id }) => id)).not.toContain('customTypes');
    });

    it('lists views on their own', () => {
        const { names, rows } = setup({
            tables: [
                sampleTable('users'),
                sampleTable('active_users', { isView: true }),
            ],
        });

        expect(names('tables')).toEqual(['users']);
        expect(names('views')).toEqual(['active_users']);
        expect(rows('views')[0]).toMatchObject({
            kind: 'view',
            key: 'table:active_users',
        });
    });

    describe('sort', () => {
        const tables = [
            sampleTable('t10', { order: 0 }),
            sampleTable('t2', { order: 1 }),
            sampleTable('new'),
            sampleTable('added'),
        ];

        it.each([
            // Tables without a place follow the ones that were moved
            ['custom', ['t10', 't2', 'added', 'new']],
            ['name_asc', ['added', 'new', 't2', 't10']],
            ['name_desc', ['t10', 't2', 'new', 'added']],
        ] as const)('%s', (sort, expected) => {
            expect(setup({ tables, sort }).names('tables')).toEqual(expected);
        });

        it('applies to the other sections as well', () => {
            const areas = [
                area('b', { order: 0 }),
                area('a', { order: 1 }),
                area('c', { order: 2 }),
            ];

            expect(setup({ areas }).names('areas')).toEqual(['b', 'a', 'c']);
            expect(setup({ areas, sort: 'name_desc' }).names('areas')).toEqual([
                'c',
                'b',
                'a',
            ]);
        });
    });

    describe('search', () => {
        it('finds names in all sections, whatever the case', () => {
            const { names } = setup({ search: '  USER ' });

            expect(names('tables')).toEqual(['users']);
            expect(names('relationships')).toEqual([
                'orders.orders_ref',
                'logs → users',
            ]);
            expect(names('areas')).toEqual([]);
        });

        it('finds a table by a column and says which one', () => {
            const { rows } = setup({ search: 'logs_ref' });

            expect(rows('tables')).toMatchObject([
                { name: 'logs', match: 'logs_ref' },
            ]);
        });

        it('does not mention a column if the name fits', () => {
            const { rows } = setup({ search: 'logs' });

            expect(rows('tables')[0].match).toBeUndefined();
        });

        it('finds a relationship by the name of its constraint', () => {
            const { rows } = setup({ search: 'user_fk' });

            expect(rows('relationships')).toMatchObject([
                { name: 'orders.orders_ref', match: 'orders_user_fk' },
            ]);
        });

        it('finds relationships by the tables they connect', () => {
            const { names } = setup({
                relationships: [
                    { ...createSampleDiagram().relationships![0], name: 'fk' },
                ],
                search: 'orders',
            });

            expect(names('relationships')).toEqual(['orders.orders_ref']);
        });

        it('counts what it found', () => {
            const { section } = setup({
                search: 'o',
                hiddenTableIds: new Set(['logs']),
            });

            expect(section('tables')).toMatchObject({
                count: 2,
                hiddenCount: 1,
            });
        });
    });

    describe('groups', () => {
        const tables = [
            sampleTable('invoices', { schema: 'sales', parentAreaId: 'b' }),
            sampleTable('users', { schema: 'public' }),
            sampleTable('audit', { schema: 'admin', parentAreaId: 'gone' }),
            sampleTable('logs', { schema: null, parentAreaId: 'a' }),
        ];

        it('has no headings without grouping, but names the schema', () => {
            const { section, rows } = setup({ tables });

            expect(section('tables')).toMatchObject({ grouping: 'none' });
            expect(rows('tables').map(({ detail }) => detail)).toEqual([
                'admin',
                'sales',
                'public',
                'public',
            ]);
        });

        it('by schema: the default one first, then by name', () => {
            const { groups, rows } = setup({ tables, grouping: 'schema' });

            expect(groups('tables')).toEqual([
                ['public', ['logs', 'users']],
                ['admin', ['audit']],
                ['sales', ['invoices']],
            ]);
            expect(rows('tables')[0].detail).toBeUndefined();
        });

        it('by schema: tables without one come last', () => {
            const { groups } = setup({
                tables,
                grouping: 'schema',
                databaseType: DatabaseType.ORACLE,
            });

            expect(groups('tables').at(-1)).toEqual([undefined, ['logs']]);
        });

        it('by area: in the order of the areas, then the other tables', () => {
            const { groups } = setup({
                tables,
                areas: [
                    area('b', { order: 0 }),
                    area('a', { order: 1 }),
                    area('empty', { order: 2 }),
                ],
                grouping: 'area',
            });

            expect(groups('tables')).toEqual([
                ['b', ['invoices']],
                ['a', ['logs']],
                [undefined, ['audit', 'users']],
            ]);
        });

        it('leaves out groups in which nothing was found', () => {
            const { groups } = setup({
                tables,
                grouping: 'schema',
                search: 'invoice',
            });

            expect(groups('tables')).toEqual([['sales', ['invoices']]]);
        });

        it('counts the hidden tables of each group', () => {
            const { section } = setup({
                tables,
                grouping: 'schema',
                hiddenTableIds: new Set(['logs', 'audit']),
            });

            expect(section('tables').hiddenCount).toBe(2);
            expect(
                section('tables').groups.map(({ hiddenCount }) => hiddenCount)
            ).toEqual([1, 1, 0]);
        });
    });

    describe('hidden objects', () => {
        it('hides a relationship with one of its tables', () => {
            const { rows } = setup({ hiddenTableIds: new Set(['orders']) });

            expect(
                rows('relationships').map(({ kind, isHidden }) => [
                    kind,
                    isHidden,
                ])
            ).toEqual([
                ['relationship', true],
                ['dependency', false],
            ]);
        });

        it('hides an area with the last of its tables', () => {
            const tables = [
                sampleTable('one', { parentAreaId: 'a' }),
                sampleTable('two', { parentAreaId: 'a' }),
            ];
            const isHidden = (...ids: string[]) =>
                setup({
                    tables,
                    areas: [area('a'), area('empty')],
                    hiddenTableIds: new Set(ids),
                })
                    .rows('areas')
                    .map((row) => row.isHidden);

            expect(isHidden('one')).toEqual([false, false]);
            expect(isHidden('one', 'two')).toEqual([true, false]);
        });
    });
});

describe('getHiddenTableIds', () => {
    const tables = [
        sampleTable('users'),
        sampleTable('invoices', { schema: 'sales' }),
        sampleTable('totals', { schema: 'sales', isView: true }),
    ];
    const hidden = (
        filter: { schemaIds?: string[]; tableIds?: string[] } | undefined,
        showDBViews = true
    ) => [
        ...getHiddenTableIds({
            tables,
            filter,
            showDBViews,
            databaseType: DatabaseType.POSTGRESQL,
        }),
    ];

    it('is empty without a filter', () => {
        expect(hidden(undefined)).toEqual([]);
        expect(hidden({})).toEqual([]);
    });

    it('contains what the filter leaves out', () => {
        expect(hidden({ schemaIds: ['sales'] })).toEqual(['users']);
        expect(hidden({ tableIds: ['users'] })).toEqual(['invoices', 'totals']);
    });

    it('contains all views while views are switched off', () => {
        expect(hidden({}, false)).toEqual(['totals']);
    });
});
