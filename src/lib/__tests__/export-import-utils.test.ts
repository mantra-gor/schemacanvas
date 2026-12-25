import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import { buildRichDiagram } from '@/lib/data/sql-export/__tests__/fixtures/rich-diagram';
import {
    diagramFromJSONInput,
    diagramFromJSONInputWithNotices,
    diagramToJSONOutput,
} from '../export-import-utils';
import { cloneDiagram } from '../clone';
import { getTableIndexesWithPrimaryKey } from '@/lib/domain/db-index';

const withVisuals = (diagram: Diagram): Diagram => {
    const tables = diagram.tables!.map((table, index) => ({
        ...table,
        x: index * 310.5,
        y: index * -40,
        color: '#ff6b6b',
        width: 280,
        expanded: index % 2 === 0,
        parentAreaId: index === 0 ? 'area-1' : null,
        indexes: getTableIndexesWithPrimaryKey({ table }).map((idx) =>
            idx.isPrimaryKey ? { ...idx, name: `pk_${table.name}` } : idx
        ),
    }));
    return {
        ...diagram,
        name: 'Shop – ünïcode',
        databaseEdition: undefined,
        tables,
        areas: [
            {
                id: 'area-1',
                name: 'Core',
                x: -50,
                y: -50,
                width: 900,
                height: 600,
                color: 'var(--color-tag-3)',
                order: 1,
            },
        ],
        notes: [
            {
                id: 'note-1',
                content: 'Remember to **index** orders',
                x: 1200,
                y: 30,
                width: 200,
                height: 120,
                color: 'var(--color-tag-2)',
            },
        ],
    };
};

/** JSON with running ids; equal outputs mean nothing but ids/dates changed */
const canonical = (diagram: Diagram) => {
    const parsed = JSON.parse(diagramToJSONOutput(diagram));
    delete parsed.id;
    delete parsed.createdAt;
    delete parsed.updatedAt;
    return parsed;
};

describe('diagram JSON round trip', () => {
    it.each([
        DatabaseType.POSTGRESQL,
        DatabaseType.MYSQL,
        DatabaseType.CLICKHOUSE,
        DatabaseType.BIGQUERY,
    ])('is lossless for %s', (databaseType) => {
        const original = withVisuals(buildRichDiagram(databaseType));
        const json = diagramToJSONOutput(original);
        const { diagram, notices } = diagramFromJSONInputWithNotices(json);

        expect(notices).toEqual([]);
        expect(diagram.id).not.toBe(original.id);
        expect(canonical(diagram)).toEqual(canonical(original));
        // References still resolve after the ids were regenerated
        const table = diagram.tables!.find((t) => t.parentAreaId);
        expect(diagram.areas!.map((a) => a.id)).toContain(table!.parentAreaId);
        expect(
            diagram.tables!.flatMap((t) =>
                t.indexes.filter((i) => i.isPrimaryKey).map((i) => i.name)
            )
        ).toContain(`pk_${original.tables![0].name}`);
    });

    it('accepts fixtures in the older format', () => {
        const dir = join(__dirname, '../dbml/dbml-export/__tests__/cases');
        const files = readdirSync(dir).filter((file) => file.endsWith('.json'));
        expect(files.length).toBeGreaterThan(3);
        files.forEach((file) => {
            const diagram = diagramFromJSONInput(
                readFileSync(join(dir, file), 'utf8')
            );
            expect(diagram.tables?.length ?? 0).toBeGreaterThan(0);
        });
    });
});

describe('diagram JSON errors', () => {
    it('reports syntax errors with a position', () => {
        expect(() =>
            diagramFromJSONInput('{\n  "name": "x",\n  oops\n}')
        ).toThrow(/^Invalid JSON at line 3/);
    });

    it('names the bad path', () => {
        const original = buildRichDiagram(DatabaseType.POSTGRESQL);
        const parsed = JSON.parse(diagramToJSONOutput(original));
        parsed.tables[1].fields[0].name = 42;
        expect(() => diagramFromJSONInput(JSON.stringify(parsed))).toThrow(
            'tables[1].fields[0].name: expected string, found 42'
        );
        delete parsed.databaseType;
        expect(() => diagramFromJSONInput(JSON.stringify(parsed))).toThrow(
            /databaseType: required/
        );
    });

    it('drops nulls the schema does not allow', () => {
        const parsed = JSON.parse(
            diagramToJSONOutput(
                withVisuals(buildRichDiagram(DatabaseType.POSTGRESQL))
            )
        );
        parsed.databaseEdition = null;
        parsed.tables[0].indexes[0].type = null;
        expect(() =>
            diagramFromJSONInput(JSON.stringify(parsed))
        ).not.toThrow();
    });

    it('repairs dangling references with a notice', () => {
        const parsed = JSON.parse(
            diagramToJSONOutput(
                withVisuals(buildRichDiagram(DatabaseType.POSTGRESQL))
            )
        );
        parsed.relationships[0].sourceFieldId = 'missing';
        parsed.tables[0].parentAreaId = 'gone';
        parsed.areas = [];
        parsed.tables[0].indexes[0].fieldIds.push('missing');
        const { diagram, notices } = diagramFromJSONInputWithNotices(
            JSON.stringify(parsed)
        );
        expect(diagram.relationships).toHaveLength(
            parsed.relationships.length - 1
        );
        expect(notices).toEqual([
            '1 relationship(s) pointed to missing tables or fields and were removed',
            '1 index column(s) pointed to missing fields and were removed',
            '1 table(s) belonged to a missing area and were taken out of it',
        ]);
    });
});

describe('diagram JSON written by hand', () => {
    const table = (id: string, fieldIds: string[]) => ({
        id,
        name: `table ${id}`,
        x: 0,
        y: 0,
        color: 'var(--color-tag-5)',
        isView: false,
        createdAt: 1,
        fields: fieldIds.map((fieldId) => ({
            id: fieldId,
            name: `field ${fieldId}`,
            type: { id: 'bigint', name: 'bigint' },
            primaryKey: false,
            unique: false,
            nullable: true,
            createdAt: 1,
        })),
        indexes: [
            {
                id: '1',
                name: 'by_last',
                unique: false,
                fieldIds: fieldIds.slice(-1),
                createdAt: 1,
            },
        ],
    });
    const read = (content: object) =>
        diagramFromJSONInputWithNotices(
            JSON.stringify({
                id: 'x',
                name: 'x',
                databaseType: 'postgresql',
                ...content,
            })
        );

    it('may count every kind of element from 1', () => {
        const { diagram, notices } = read({
            tables: [
                { ...table('1', ['1', '2']), parentAreaId: '1' },
                table('2', ['1', '2']),
            ],
            areas: [
                {
                    id: '1',
                    name: 'a',
                    x: 0,
                    y: 0,
                    width: 1,
                    height: 1,
                    color: '#fff',
                },
            ],
            relationships: [
                {
                    id: '1',
                    name: 'r',
                    sourceTableId: '2',
                    sourceFieldId: '1',
                    targetTableId: '1',
                    targetFieldId: '2',
                    sourceCardinality: 'many',
                    targetCardinality: 'one',
                    createdAt: 1,
                },
            ],
        });
        expect(notices).toEqual([]);

        const [first, second] = diagram.tables!;
        const ids = [
            ...diagram.tables!.flatMap(({ id, fields, indexes }) => [
                id,
                ...fields.map((field) => field.id),
                ...indexes.map((index) => index.id),
            ]),
            diagram.areas![0].id,
            diagram.relationships![0].id,
        ];
        expect(new Set(ids).size).toBe(ids.length);
        expect(first.parentAreaId).toBe(diagram.areas![0].id);
        expect(second.indexes[0].fieldIds).toEqual([second.fields[1].id]);
        expect(diagram.relationships![0]).toMatchObject({
            sourceTableId: second.id,
            sourceFieldId: second.fields[0].id,
            targetTableId: first.id,
            targetFieldId: first.fields[1].id,
        });
    });

    it('replaces ids that stand for two elements of one kind', () => {
        const { diagram, notices } = read({
            tables: [table('1', ['a', 'a']), table('1', ['a'])],
        });
        expect(notices).toEqual([
            '2 id(s) were used more than once and were replaced',
        ]);
        const [first, second] = diagram.tables!;
        expect(first.id).not.toBe(second.id);
        expect(first.fields[0].id).not.toBe(first.fields[1].id);
        expect(second.indexes[0].fieldIds).toEqual([second.fields[0].id]);
    });

    it('replaces the colours of earlier versions, but keeps own ones', () => {
        const { diagram } = read({
            tables: ['#8EB7FF', '#ff6b8a', '#123456'].map((color, index) => ({
                ...table(`${index}`, [`f${index}`]),
                color,
            })),
        });
        expect(diagram.tables!.map(({ color }) => color)).toEqual([
            'var(--color-tag-1)',
            'var(--color-tag-10)',
            '#123456',
        ]);
    });

    it('takes no CSS and no endless numbers from a file', () => {
        const color = 'url(http://example.com/x.png)';
        const { diagram } = read({ tables: [{ ...table('1', ['1']), color }] });
        expect(diagram.tables![0].color).toBe('var(--color-tag-1)');

        expect(() =>
            diagramFromJSONInput(
                JSON.stringify({
                    id: 'x',
                    name: 'x',
                    databaseType: 'postgresql',
                    tables: [table('1', ['1'])],
                }).replace('"x":0', '"x":1e999')
            )
        ).toThrow(/tables\[0\]\.x/);
    });
});

it('a new index without columns survives a backup', () => {
    const original = withVisuals(buildRichDiagram(DatabaseType.POSTGRESQL));
    original.tables![0].indexes.push({
        id: 'new',
        name: 'index_1',
        unique: false,
        fieldIds: [],
        createdAt: 1,
    });
    const { diagram, notices } = diagramFromJSONInputWithNotices(
        diagramToJSONOutput(original)
    );
    expect(diagram.tables![0].indexes.at(-1)?.name).toBe('index_1');
    expect(notices).toEqual([]);
});

describe('clone', () => {
    it('keeps primary key names and areas when copying a diagram', () => {
        const original = withVisuals(buildRichDiagram(DatabaseType.POSTGRESQL));
        const { diagram } = cloneDiagram(original);
        expect(diagram.tables![0].parentAreaId).toBe(diagram.areas![0].id);
        expect(
            diagram.tables![0].indexes.find((i) => i.isPrimaryKey)?.name
        ).toBe(`pk_${original.tables![0].name}`);
    });
});
