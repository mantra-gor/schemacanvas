import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import { DBCustomTypeKind } from '@/lib/domain/db-custom-type';
import type { DBField } from '@/lib/domain/db-field';
import type { DBIndex } from '@/lib/domain/db-index';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import type { DBTable } from '@/lib/domain/db-table';
import type { Diagram } from '@/lib/domain/diagram';
import { importDBMLToDiagram } from '../../dbml-import/dbml-import';
import {
    describeDBMLOmissions,
    exportDiagramDBML,
    generateDBMLFromDiagram,
} from '../dbml-export';

const field = (name: string, changes: Partial<DBField> = {}): DBField => ({
    id: name,
    name,
    type: { id: 'int', name: 'int' },
    primaryKey: false,
    unique: false,
    nullable: true,
    createdAt: 0,
    ...changes,
});

const table = (
    name: string,
    fields: DBField[],
    changes: Partial<DBTable> = {}
): DBTable => ({
    id: name,
    name,
    x: 0,
    y: 0,
    fields: fields.map((f) => ({ ...f, id: `${name}.${f.id}` })),
    indexes: [],
    color: '#8eb7ff',
    isView: false,
    createdAt: 0,
    ...changes,
});

const index = (
    name: string,
    fieldIds: string[],
    changes: Partial<DBIndex> = {}
): DBIndex => ({
    id: name,
    name,
    fieldIds,
    unique: false,
    createdAt: 0,
    ...changes,
});

const relationship = (
    name: string,
    [from, to]: [string, string],
    changes: Partial<DBRelationship> = {}
): DBRelationship => ({
    id: `${name}:${from}:${to}`,
    name,
    sourceTableId: from.split('.')[0],
    sourceFieldId: from,
    targetTableId: to.split('.')[0],
    targetFieldId: to,
    sourceCardinality: 'one',
    targetCardinality: 'many',
    createdAt: 0,
    ...changes,
});

const diagram = (
    tables: DBTable[],
    changes: Partial<Diagram> = {}
): Diagram => ({
    id: 'd',
    name: 'Test',
    databaseType: DatabaseType.POSTGRESQL,
    createdAt: new Date(),
    updatedAt: new Date(),
    tables,
    relationships: [],
    ...changes,
});

/** The text, after making sure that it can be read again */
const write = async (source: Diagram, inline = false): Promise<string> => {
    const { dbml, error } = exportDiagramDBML(source, { inline });
    expect(error).toBeUndefined();
    await importDBMLToDiagram(dbml, { databaseType: source.databaseType });
    return dbml;
};

const writeColumns = async (
    fields: DBField[],
    databaseType: DatabaseType = DatabaseType.POSTGRESQL
): Promise<string[]> =>
    (await write(diagram([table('t', fields)], { databaseType })))
        .split('\n')
        .slice(1, 1 + fields.length)
        .map((line) => line.trim());

describe('types', () => {
    it('writes sizes, and quotes only what the language needs in quotes', async () => {
        const type = (name: string, changes: Partial<DBField> = {}) =>
            field('f', { type: { id: name, name }, ...changes });
        const written = async (f: DBField, databaseType?: DatabaseType) =>
            (await writeColumns([f], databaseType))[0].replace('"f" ', '');

        expect(
            await written(type('char', { characterMaximumLength: '3' }))
        ).toBe('char(3)');
        expect(await written(type('numeric', { precision: 5 }))).toBe(
            'numeric(5)'
        );
        expect(await written(type('numeric', { precision: 5, scale: 2 }))).toBe(
            'numeric(5,2)'
        );
        expect(
            await written(
                type('varchar', { characterMaximumLength: '9', isArray: true })
            )
        ).toBe('varchar(9)[]');
        expect(
            await written(
                type('nvarchar', { characterMaximumLength: 'max' }),
                DatabaseType.SQL_SERVER
            )
        ).toBe('nvarchar(max)');
        expect(await written(type('timestamp with time zone'))).toBe(
            '"timestamp with time zone"'
        );
        expect(await written(type('geometry(Point,4326)'))).toBe(
            '"geometry(Point,4326)"'
        );
        expect(await written(type('int unsigned'), DatabaseType.MYSQL)).toBe(
            '"int unsigned"'
        );
        expect(
            await written(type("enum('a','it''s')"), DatabaseType.MYSQL)
        ).toBe(`"enum('a','it''s')"`);
    });

    it('leaves out the brackets where the database has no arrays', async () => {
        expect(
            await writeColumns(
                [field('tags', { isArray: true })],
                DatabaseType.MYSQL
            )
        ).toEqual(['"tags" int']);
    });
});

describe('defaults', () => {
    const written = async (value: string, databaseType?: DatabaseType) =>
        (await writeColumns([field('f', { default: value })], databaseType))[0]
            .replace('"f" int', '')
            .replace(/^ \[default: (.*)\]$/, '$1');

    it.each([
        // Text
        ["'standard'", "'standard'"],
        ["'it''s'", "'it\\'s'"],
        ["'Unknown??Realm'", "'Unknown??Realm'"],
        ["'C:\\dir'", "'C:\\\\dir'"],
        // Words without quotes are texts as well
        ['EUR', "'EUR'"],
        ['active', "'active'"],
        // Numbers, as long as the language keeps them
        ['0', '0'],
        ['-1.5', '-1.5'],
        ['10.00', '10.00'],
        ['12345678901234567890', '`12345678901234567890`'],
        // Values and expressions
        ['TRUE', 'true'],
        ['NULL', 'null'],
        ['NOW', '`NOW()`'],
        ['now()', '`now()`'],
        ['CURRENT_DATE', '`CURRENT_DATE`'],
        ["nextval('ids'::regclass)", "`nextval('ids'::regclass)`"],
        ["'{}'::jsonb", "`'{}'::jsonb`"],
        ['', ''],
    ])('writes %s as %s', async (value, expected) => {
        expect(await written(value)).toBe(expected);
    });

    it('writes the way SQL Server and MySQL store them', async () => {
        const { SQL_SERVER, MYSQL } = DatabaseType;
        expect(await written('((0))', SQL_SERVER)).toBe('0');
        expect(await written("('new')", SQL_SERVER)).toBe("'new'");
        expect(await written("(N'new')", SQL_SERVER)).toBe("`N'new'`");
        expect(await written('(getdate())', SQL_SERVER)).toBe('`getdate()`');
        expect(await written('(`a` + `b c`)', MYSQL)).toBe('`(a + "b c")`');
        // No way to write a backtick
        expect(await written("concat('`')", MYSQL)).toBe('');
    });
});

describe('names and texts', () => {
    it('keeps every character', async () => {
        const source = diagram([
            table(
                'say "hi"\\',
                [
                    field('naïve\tname', { comments: "it's\na note\\" }),
                    field('имя'),
                ],
                { schema: 'my "schema"', comments: 'Two\nlines' }
            ),
        ]);
        const dbml = await write(source);
        const { tables } = await importDBMLToDiagram(dbml, {
            databaseType: DatabaseType.POSTGRESQL,
        });
        expect(tables![0]).toMatchObject({
            schema: 'my "schema"',
            name: 'say "hi"\\',
            comments: 'Two\nlines',
        });
        expect(tables![0].fields.map(({ name }) => name)).toEqual([
            'naïve\tname',
            'имя',
        ]);
        expect(tables![0].fields[0].comments).toBe("it's\na note\\");
    });

    it('numbers columns whose name repeats', async () => {
        expect(
            await writeColumns([
                field('a'),
                field('a_2', { id: 'second' }),
                field('a', { id: 'third' }),
            ])
        ).toEqual(['"a" int', '"a_2" int', '"a_3" int']);
    });
});

describe('keys, indexes and checks', () => {
    it('writes an auto-increment key', async () => {
        expect(
            await writeColumns(
                [
                    field('id', {
                        type: { id: 'integer', name: 'integer' },
                        primaryKey: true,
                        nullable: false,
                        increment: true,
                    }),
                ],
                DatabaseType.SQLITE
            )
        ).toEqual(['"id" integer [pk, not null, increment]']);
    });

    it('writes each column of an index once and leaves names alone', async () => {
        const dbml = await write(
            diagram([
                table('t', [field('id'), field('is_default'), field('b c')], {
                    indexes: [
                        index('idx_t_is_default', ['t.is_default']),
                        index('twice', ['t.id', 't.b c', 't.id'], {
                            unique: true,
                            type: 'hash',
                        }),
                    ],
                }),
            ])
        );
        expect(dbml).toContain('    is_default [name: "idx_t_is_default"]\n');
        expect(dbml).toContain(
            '    (id, "b c") [type: hash, unique, name: "twice"]\n'
        );
    });

    it('leaves out checks that are not valid or cannot be written', async () => {
        const check = (expression: string) => ({
            id: expression,
            expression,
            createdAt: 0,
        });
        const dbml = await write(
            diagram(
                [
                    table('t', [field('id')], {
                        checkConstraints: [
                            check('`id` > 0'),
                            check('id <'),
                            check(' '),
                            check("id <> '`'"),
                            check('id\n  < 9'),
                        ],
                    }),
                ],
                { databaseType: DatabaseType.MYSQL }
            )
        );
        expect(dbml).toContain('  checks {\n    `id > 0`\n    `id < 9`\n  }');
    });
});

describe('relationships', () => {
    const tables = () => [
        table('wizards', [
            field('id', { primaryKey: true, nullable: false }),
            field('mentor_id'),
        ]),
        table('spells', [field('id'), field('owner_id')]),
    ];

    it('keeps names, also when two tables use the same', async () => {
        const dbml = await write(
            diagram(tables(), {
                relationships: [
                    relationship('fk_mentor', [
                        'wizards.id',
                        'wizards.mentor_id',
                    ]),
                    relationship('fk_mentor', [
                        'wizards.id',
                        'spells.owner_id',
                    ]),
                ],
            })
        );
        expect(dbml.match(/^Ref.*$/gm)).toEqual([
            'Ref "fk_mentor":"wizards"."id" < "wizards"."mentor_id"',
            'Ref "fk_mentor":"wizards"."id" < "spells"."owner_id"',
        ]);
    });

    it('leaves out what the language does not allow', async () => {
        const dbml = await write(
            diagram(tables(), {
                relationships: [
                    // A column that refers to itself
                    relationship('self', ['wizards.id', 'wizards.id']),
                    relationship('a', ['wizards.id', 'spells.id']),
                    // The same columns once more, in the other direction
                    relationship('b', ['spells.id', 'wizards.id']),
                    relationship('gone', ['wizards.id', 'nowhere.id']),
                ],
            })
        );
        expect(dbml.match(/^Ref.*$/gm)).toEqual([
            'Ref "a":"wizards"."id" < "spells"."id"',
        ]);
    });

    it('writes references in the line of the column', async () => {
        const source = diagram(tables(), {
            relationships: [
                relationship('owner', ['wizards.id', 'spells.owner_id']),
                relationship('one', ['wizards.id', 'spells.id'], {
                    targetCardinality: 'one',
                }),
                relationship('mentor', ['wizards.id', 'wizards.mentor_id'], {
                    onDelete: 'set null',
                }),
            ],
        });
        const dbml = await write(source, true);
        expect(dbml).toContain('"owner_id" int [ref: > "wizards"."id"]');
        expect(dbml).toContain('"id" int [ref: - "wizards"."id"]');
        // Actions have no place there
        expect(dbml.match(/^Ref.*$/gm)).toEqual([
            'Ref "mentor":"wizards"."id" < "wizards"."mentor_id" [delete: set null]',
        ]);
    });
});

describe('the whole diagram', () => {
    it('writes tables in the order of the list', async () => {
        const dbml = await write(
            diagram([
                table('c', [field('id')], { order: 2 }),
                table('a', [field('id')], { order: 1 }),
                table('later', [field('id')]),
                table('b', [field('id')], { order: 0 }),
            ])
        );
        expect(dbml.match(/(?<=^Table ").*(?=")/gm)).toEqual([
            'b',
            'a',
            'c',
            'later',
        ]);
    });

    it('says what it leaves out', async () => {
        const source = diagram(
            [
                table('t', [field('id')], { schema: 'public' }),
                table('t', [field('id')], { id: 'again' }),
                table('empty', []),
                table('v', [field('id')], { isView: true }),
            ],
            {
                customTypes: [
                    {
                        id: 'c',
                        name: 'address',
                        kind: DBCustomTypeKind.composite,
                        fields: [{ field: 'street', type: 'text' }],
                    },
                    { id: 'e', name: 'e', kind: DBCustomTypeKind.enum },
                ],
            }
        );
        expect((await write(source)).match(/^\w+ .*(?= \{)/gm)).toEqual([
            'Table "public"."t"',
        ]);
        expect(describeDBMLOmissions(source)).toEqual([
            'Views are not part of DBML and are left out: "v"',
            'Composite types are not part of DBML and are left out: "address"',
            'Tables without columns are left out: "empty"',
            'Tables whose name repeats are left out: "t"',
            'Enums without values or with a repeated name are left out: "e"',
        ]);
    });

    it('is an empty text for an empty diagram', () => {
        expect(generateDBMLFromDiagram(diagram([]))).toEqual({
            standardDbml: '\n',
            inlineDbml: '\n',
        });
    });
});
