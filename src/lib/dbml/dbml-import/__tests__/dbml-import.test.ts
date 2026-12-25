import { describe, expect, it } from 'vitest';
import { defaultTableColor } from '@/lib/colors';
import { DatabaseType } from '@/lib/domain/database-type';
import type { DBField } from '@/lib/domain/db-field';
import type { Diagram } from '@/lib/domain/diagram';
import { importDBML, importDBMLToDiagram } from '../dbml-import';
import { DBMLValidationError, parseDBMLError } from '../dbml-import-error';

const read = (
    dbml: string,
    databaseType: DatabaseType = DatabaseType.POSTGRESQL
): Promise<Diagram> => importDBMLToDiagram(dbml, { databaseType });

const readColumns = async (
    columns: string,
    databaseType?: DatabaseType
): Promise<Record<string, DBField>> => {
    const { tables } = await read(`Table t {\n${columns}\n}`, databaseType);
    return Object.fromEntries(
        tables![0].fields.map((field) => [field.name, field])
    );
};

const readError = async (dbml: string, databaseType?: DatabaseType) => {
    const error = await read(dbml, databaseType).then(
        () => undefined,
        (reason) => reason
    );
    expect(error).toBeInstanceOf(DBMLValidationError);
    return parseDBMLError(error)!;
};

/** `source.column 1-n target.column`, one for each pair of columns */
const describeRelationships = ({ tables, relationships }: Diagram) => {
    const end = (tableId: string, fieldId: string) => {
        const table = tables!.find(({ id }) => id === tableId)!;
        return `${table.name}.${table.fields.find(({ id }) => id === fieldId)!.name}`;
    };
    const sign = { one: '1', many: 'n' };
    return relationships!.map(
        (row) =>
            `${end(row.sourceTableId, row.sourceFieldId)} ${sign[row.sourceCardinality]}-${sign[row.targetCardinality]} ${end(row.targetTableId, row.targetFieldId)}`
    );
};

describe('types', () => {
    it('reads sizes, arrays and synonyms', async () => {
        const fields = await readColumns(`
            a varchar(80)
            b numeric(10,2)
            c "character varying"(255)
            d text[]
            e varchar(20)[]
            f "timestamp with time zone"
            g numeric(5,2)[]
        `);
        expect(fields.a).toMatchObject({
            type: { id: 'varchar', name: 'varchar' },
            characterMaximumLength: '80',
        });
        expect(fields.b).toMatchObject({
            type: { id: 'numeric' },
            precision: 10,
            scale: 2,
        });
        expect(fields.c).toMatchObject({
            type: { id: 'varchar', name: 'varchar' },
            characterMaximumLength: '255',
        });
        expect(fields.d).toMatchObject({ type: { id: 'text' }, isArray: true });
        expect(fields.e).toMatchObject({
            type: { id: 'varchar' },
            characterMaximumLength: '20',
            isArray: true,
        });
        expect(fields.f.type.id).toBe('timestamptz');
        expect(fields.g).toMatchObject({
            precision: 5,
            scale: 2,
            isArray: true,
        });
    });

    it('keeps what a database adds to its types', async () => {
        const fields = await readColumns(
            `
            a "int unsigned"
            b "enum('small','it''s big')"
            c set('a','b')
            d "DECIMAL(8,2) unsigned"
            `,
            DatabaseType.MYSQL
        );
        expect(fields.a.type.name).toBe('int unsigned');
        expect(fields.b.type.name).toBe("enum('small','it''s big')");
        expect(fields.c.type.name).toBe("set('a','b')");
        expect(fields.d).toMatchObject({
            type: { name: 'decimal unsigned' },
            precision: 8,
            scale: 2,
        });
    });

    it('keeps the case of a type it does not know', async () => {
        const { a, b, c } = await readColumns(
            'a MoneyAmount\nb "Big Money"\nc crm.MoneyAmount'
        );
        expect(a.type.name).toBe('MoneyAmount');
        expect(b.type.name).toBe('Big Money');
        expect(c.type.name).toBe('crm.MoneyAmount');
    });

    it('takes an enum without values for a text', async () => {
        const { status } = await readColumns('status enum // to do');
        expect(status.type).toEqual({ id: 'varchar', name: 'varchar' });
    });

    it('names the line of an array where the database has none', async () => {
        expect(
            await readError(
                'Table t {\n  id int\n  tags text[]\n}',
                DatabaseType.MYSQL
            )
        ).toEqual({
            line: 3,
            column: 3,
            message: expect.stringContaining(
                'Array types are not supported for mysql database. Field "tags"'
            ),
        });
    });

    it('finds the enum of a column', async () => {
        const { tables, customTypes } = await read(`
            Table t {
              a status
              b STATUS
              c crm.status
              d status[]
              e "Status"
            }
            Enum status {
              new [note: 'just made']
              "it's done"
            }
            Enum crm.status { lead }
            Enum "Status" { x }
        `);
        expect(tables![0].fields.map(({ type }) => type)).toEqual([
            { id: 'status', name: 'status' },
            { id: 'status', name: 'status' },
            { id: 'status', name: 'status' },
            { id: 'status', name: 'status' },
            { id: 'Status', name: 'Status' },
        ]);
        expect(tables![0].fields[3].isArray).toBe(true);
        expect(
            customTypes!.map(({ schema, name, values }) => [
                schema,
                name,
                values,
            ])
        ).toEqual([
            ['public', 'status', ['new', "it's done"]],
            ['crm', 'status', ['lead']],
            ['public', 'Status', ['x']],
        ]);
    });
});

describe('columns', () => {
    it('reads defaults as SQL', async () => {
        const fields = await readColumns(`
            text varchar [default: 'it\\'s']
            amount numeric(20,4) [default: 0.0000]
            large bigint [default: 12345678901234567890]
            negative int [default: -1]
            flag boolean [default: false]
            nothing int [default: null]
            made_at timestamp [default: \`now()\`]
            called timestamp [default: 'now()']
            literal text [default: 'now()']
            none text
        `);
        expect(
            Object.fromEntries(
                Object.values(fields).map((field) => [
                    field.name,
                    field.default,
                ])
            )
        ).toEqual({
            text: "'it''s'",
            amount: '0.0000',
            large: '12345678901234567890',
            negative: '-1',
            flag: 'false',
            nothing: 'null',
            made_at: 'now()',
            called: 'now()',
            literal: "'now()'",
            none: undefined,
        });
    });

    it('reads settings and notes', async () => {
        const { id, email, plain } = await readColumns(`
            id int [pk, increment, note: '''
              Two
              lines
            ''']
            email text [not null, unique]
            plain text
        `);
        expect(id).toMatchObject({
            primaryKey: true,
            unique: true,
            nullable: false,
            increment: true,
            comments: expect.stringMatching(/^Two\nlines/),
        });
        expect(email).toMatchObject({
            primaryKey: false,
            unique: true,
            nullable: false,
        });
        expect(plain).toMatchObject({ unique: false, nullable: true });
        expect(plain).not.toHaveProperty('comments');
    });
});

describe('tables', () => {
    it('keeps names as they are written', async () => {
        const { tables } = await read(`\uFEFF
            Table "régions" {
              "naïve name" int
              имя text // комментарий
              "say \\"hi\\"" text
            }
            Table "Order Items" as I { id int }
            Table one_line { id int [pk] }
        `);
        expect(tables!.map(({ name, order }) => [name, order])).toEqual([
            ['régions', 0],
            ['Order Items', 1],
            ['one_line', 2],
        ]);
        expect(tables![0].fields.map(({ name }) => name)).toEqual([
            'naïve name',
            'имя',
            'say "hi"',
        ]);
    });

    it.each([
        [DatabaseType.POSTGRESQL, 'public', 'crm'],
        [DatabaseType.SQL_SERVER, 'dbo', 'crm'],
        [DatabaseType.SQLITE, undefined, 'crm'],
    ])('uses the default schema of %s', async (databaseType, none, other) => {
        const { tables } = await read(
            'Table a { id int }\nTable public.b { id int }\nTable crm.c { id int }',
            databaseType
        );
        expect(tables!.map(({ schema }) => schema)).toEqual([
            none,
            none,
            other,
        ]);
    });

    it('reads the header colour and the note', async () => {
        const { tables } = await read(`
            Table a [headercolor: #24BAB1] {
              id int
              Note: '''
                A longer
                note
              '''
            }
            Table b { id int }
        `);
        expect(tables![0]).toMatchObject({
            color: '#24BAB1',
            comments: 'A longer\nnote',
        });
        expect(tables![1].color).toBe(defaultTableColor);
        expect(tables![1].comments).toBeUndefined();
    });

    it('puts in the columns, indexes and references of partials', async () => {
        const diagram = await read(`
            TablePartial base {
              id int [pk]
              label varchar(10)
              owner_id int [ref: > users.id]
              Indexes { label [name: 'by_label'] }
            }
            TablePartial dated {
              label text
              made_at timestamp [default: \`now()\`]
              checks { \`made_at > '2000-01-01'\` }
            }
            Table users { id int [pk] }
            Table items {
              ~base
              price numeric(8,2)
              ~dated
            }
        `);
        const items = diagram.tables!.find(({ name }) => name === 'items')!;
        // The later partial wins, and what the table itself has before both
        expect(
            items.fields.map(({ name, type }) => `${name} ${type.name}`)
        ).toEqual([
            'id int',
            'owner_id int',
            'price numeric',
            'label text',
            'made_at timestamp',
        ]);
        expect(items.indexes.map(({ name }) => name)).toEqual(['', 'by_label']);
        expect(items.checkConstraints).toHaveLength(1);
        expect(describeRelationships(diagram)).toEqual([
            'users.id 1-n items.owner_id',
        ]);
    });
});

describe('keys, indexes and checks', () => {
    it('reads composite keys with their order and name', async () => {
        const { tables } = await read(`
            Table a {
              x int
              y int
              Indexes { (y, x) [pk, name: 'a_key'] }
            }
            Table b {
              x int [pk]
              y int [pk]
            }
            Table c {
              x int
              y int
              Indexes {
                (x, y) [pk]
                (x, y) [name: 'c_key', unique]
              }
            }
        `);
        const keyOf = (i: number) => {
            const { fields, indexes } = tables![i];
            expect(indexes).toHaveLength(1);
            const [{ name, fieldIds, isPrimaryKey, unique }] = indexes;
            expect([isPrimaryKey, unique]).toEqual([true, true]);
            return [
                name,
                ...fieldIds.map((id) => fields.find((f) => f.id === id)!.name),
            ];
        };
        expect(keyOf(0)).toEqual(['a_key', 'y', 'x']);
        expect(keyOf(1)).toEqual(['', 'x', 'y']);
        expect(keyOf(2)).toEqual(['c_key', 'x', 'y']);
        tables!.forEach(({ fields }) =>
            fields.forEach((field) =>
                expect(field).toMatchObject({
                    primaryKey: true,
                    nullable: false,
                    unique: false,
                })
            )
        );
    });

    it('reads indexes and says which one it leaves out', async () => {
        const { diagram, warnings, generatedNames } = await importDBML(
            `
            Table users {
              id int [pk]
              email text
              name text
              Indexes {
                email [unique, name: 'by_email', note: 'fast']
                (name, email)
                name [type: hash]
                name [type: unheard_of, name: 'odd']
                \`lower(email)\` [name: 'lowered']
              }
            }
            `,
            { databaseType: DatabaseType.POSTGRESQL }
        );
        const [, ...indexes] = diagram.tables![0].indexes;
        expect(
            indexes.map(({ name, unique, type, comments, fieldIds }) => ({
                name,
                unique,
                type,
                comments,
                columns: fieldIds.length,
            }))
        ).toEqual([
            {
                name: 'by_email',
                unique: true,
                type: undefined,
                comments: 'fast',
                columns: 1,
            },
            {
                name: 'idx_users_name_email',
                unique: false,
                type: undefined,
                comments: undefined,
                columns: 2,
            },
            {
                name: 'idx_users_name',
                unique: false,
                type: 'hash',
                comments: undefined,
                columns: 1,
            },
            {
                name: 'odd',
                unique: false,
                type: undefined,
                comments: undefined,
                columns: 1,
            },
        ]);
        expect(indexes.map(({ id }) => generatedNames.has(id))).toEqual([
            false,
            true,
            true,
            false,
        ]);
        expect(warnings).toEqual([
            'Table "users": the index "lowered" on the expression lower(email) is left out, because indexes in a diagram consist of columns',
        ]);
    });

    it('reads checks of columns and of the table', async () => {
        const { tables } = await read(`
            Table users {
              id int [pk]
              age int [check: \`age >= 0\`]
              "user name" text
              status text
              Checks {
                \`age BETWEEN 0 AND 150\` [name: 'sane_age']
                \`"user name" IS NOT NULL\`
                \`LENGTH(status) > 0\`
                \`status NOT IN ('deleted', 'banned')\`
                \`status NOT LIKE 'TEST%'\`
              }
            }
            Table empty { id int\n checks {\n } }
        `);
        expect(
            tables![0].checkConstraints!.map(({ expression }) => expression)
        ).toEqual([
            'age >= 0',
            'age BETWEEN 0 AND 150',
            '"user name" IS NOT NULL',
            'LENGTH(status) > 0',
            "status NOT IN ('deleted', 'banned')",
            "status NOT LIKE 'TEST%'",
        ]);
        expect(tables![1].checkConstraints).toBeUndefined();

        const [table] = (
            await read(
                'Table t {\n  age int [check: `[age] >= 0 AND [age] <= 100`]\n}',
                DatabaseType.SQL_SERVER
            )
        ).tables!;
        expect(table.checkConstraints![0].expression).toBe(
            '[age] >= 0 AND [age] <= 100'
        );
    });

    it.each([
        ['age >', /incomplete/],
        ['(age = 1', /parenthes/],
        ['> 0', /./],
    ])('names the line of the check %s', async (expression, reason) => {
        const inTable = await readError(
            `Table users {\n  age int\n  checks {\n    \`${expression}\`\n  }\n}`
        );
        expect(inTable).toMatchObject({ line: 4, column: 5 });
        expect(inTable.message).toContain('Invalid check constraint');
        expect(inTable.message).toMatch(reason);

        const inColumn = await readError(
            `Table users {\n  id int\n  age int [check: \`${expression}\`]\n}`
        );
        expect(inColumn.line).toBe(3);
        expect(inColumn.message).toContain('on field "age"');
    });
});

describe('relationships', () => {
    const TABLES = `
        Table users as U { id int [pk]\n org int }
        Table orders { id int [pk]\n user_id int\n user_org int }
    `;

    it.each([
        ['Ref: orders.user_id > users.id', 'users.id 1-n orders.user_id'],
        ['Ref: users.id < orders.user_id', 'users.id 1-n orders.user_id'],
        ['Ref: U.id - orders.user_id', 'users.id 1-1 orders.user_id'],
        ['Ref: users.id <> orders.id', 'users.id n-n orders.id'],
        ['Ref: users.id ?<? orders.user_id', 'users.id 1-n orders.user_id'],
        ['Ref { users.id < orders.user_id }', 'users.id 1-n orders.user_id'],
    ])('reads %s', async (ref, expected) => {
        const mirrored = expected.replace(
            /^(\S+) (\S)-(\S) (\S+)$/,
            '$4 $3-$2 $1'
        );
        const [actual, ...others] = describeRelationships(
            await read(TABLES + ref)
        );
        expect([expected, mirrored]).toContain(actual);
        expect(others).toEqual([]);
    });

    it('reads references in the line of a column', async () => {
        const diagram = await read(`
            Table users { id int [pk] }
            Table orders {
              id int [pk]
              user_id int [ref: > users.id]
              twin_id int [ref: - orders.id]
            }
        `);
        expect(describeRelationships(diagram)).toEqual([
            'users.id 1-n orders.user_id',
            'orders.id 1-1 orders.twin_id',
        ]);
    });

    it('reads composite references as one, with their actions', async () => {
        const { relationships, ...diagram } = await read(
            `${TABLES}
            Ref owner: orders.(user_id, user_org) > users.(id, org) [delete: cascade, update: set default]`
        );
        expect(describeRelationships({ ...diagram, relationships })).toEqual([
            'orders.user_id n-1 users.id',
            'orders.user_org n-1 users.org',
        ]);
        relationships!.forEach((row) =>
            expect(row).toMatchObject({
                name: 'owner',
                onDelete: 'cascade',
                onUpdate: 'set default',
            })
        );
    });

    it('gives every reference a name of its own', async () => {
        const { diagram, generatedNames } = await importDBML(
            `${TABLES}
            Ref: orders.user_id > users.id
            Ref same: orders.user_org > users.org
            Ref same: orders.id > users.id
            Ref orders_id_users_org: orders.user_id > users.org
            Ref: orders.id > users.org`,
            { databaseType: DatabaseType.POSTGRESQL }
        );
        expect(
            diagram.relationships!.map(({ id, name }) => [
                name,
                generatedNames.has(id),
            ])
        ).toEqual([
            ['orders_user_id_users_id', true],
            ['same', false],
            ['same_2', false],
            ['orders_id_users_org', false],
            // The name in the text comes first
            ['orders_id_users_org_2', true],
        ]);
    });

    it('takes the numbers off names only when an export put them there', async () => {
        const names = async (refs: string) =>
            (await read(TABLES + refs)).relationships!.map(({ name }) => name);
        expect(
            await names(`
                Ref fk_0_owner: orders.user_id > users.id
                Ref fk_1_org: orders.user_org > users.org`)
        ).toEqual(['owner', 'org']);
        expect(
            await names(`
                Ref fk_2_owner: orders.user_id > users.id
                Ref fk_1_org: orders.user_org > users.org`)
        ).toEqual(['fk_2_owner', 'fk_1_org']);
        expect(
            await names(`
                Ref fk_0_owner: orders.user_id > users.id
                Ref org: orders.user_org > users.org`)
        ).toEqual(['fk_0_owner', 'org']);
    });
});

describe('what a diagram has no place for', () => {
    it('is named in the warnings', async () => {
        const { diagram, warnings } = await importDBML(
            `
            Project shop {
              database_type: 'PostgreSQL'
              Note: 'Everything'
            }
            Table users { id int }
            Table posts { id int }
            TableGroup "Test Group" [color: #CA4243] {
              users
              posts
            }
            Note to_do {
              'country -> move here?'
            }
            Records users(id) {
              1
              2
            }
            `,
            { databaseType: DatabaseType.POSTGRESQL }
        );
        expect(diagram.tables).toHaveLength(2);
        expect(warnings).toEqual([
            'Table groups are not imported: "Test Group"',
            'Sticky notes are not imported: "to_do"',
            'Sample data (records) is not imported',
        ]);
    });
});

describe('errors', () => {
    it.each([
        [
            'an open bracket',
            'TableGroup g {\n  a\n}\n\nTable a {\n  id int [pk\n}\n',
            6,
            /./,
        ],
        [
            'an open quote',
            "Table a {\n  id int [note: 'open]\n}",
            2,
            /not closed on this line/,
        ],
        [
            'an unknown element',
            'Table a { id int }\nTabel b {\n  id int\n}',
            2,
            /"Tabel" is not an element of DBML/,
        ],
        [
            'a missing column',
            'Table a { id int }\nTable b { id int }\n\nRef: b.nope > a.id',
            4,
            /nope/,
        ],
        [
            'a repeated column',
            'Table a {\n  id int\n  id text\n}',
            2,
            /Duplicate column/,
        ],
    ])('names the line of %s', async (_, dbml, line, message) => {
        const error = await readError(dbml);
        expect(error.line).toBeGreaterThanOrEqual(line);
        expect(error.line).toBeLessThanOrEqual(line + 1);
        expect(error.message).toMatch(message);
    });

    it('reports the first one', async () => {
        const error = await readError(
            'Table a {\n  id int\n  id int\n}\nRef: a.x > b.y'
        );
        expect(error.line).toBeLessThan(5);
    });
});
