import { describe, it, expect } from 'vitest';
import { detectImportMethod } from '../detect-import-method';

describe('detectImportMethod', () => {
    describe('DBML detection', () => {
        it('should detect DBML with Table definition', () => {
            const content = `Table users {
  id int [pk]
  name varchar
}`;
            expect(detectImportMethod(content)).toBe('dbml');
        });

        it('should detect DBML with Ref definition', () => {
            const content = `Table posts {
  user_id int
}

Ref: posts.user_id > users.id`;
            expect(detectImportMethod(content)).toBe('dbml');
        });

        it('should detect DBML with pk attribute', () => {
            const content = `id integer [pk]`;
            expect(detectImportMethod(content)).toBe('dbml');
        });

        it('should detect DBML with ref attribute', () => {
            const content = `user_id int [ref: > users.id]`;
            expect(detectImportMethod(content)).toBe('dbml');
        });

        it('should detect DBML with Enum definition', () => {
            const content = `Enum status {
  active
  inactive
}`;
            expect(detectImportMethod(content)).toBe('dbml');
        });

        it('should detect DBML with TableGroup', () => {
            const content = `TableGroup commerce {
  users
  orders
}`;
            expect(detectImportMethod(content)).toBe('dbml');
        });

        it('should detect DBML with Note', () => {
            const content = `Note project_note {
  'This is a note about the project'
}`;
            expect(detectImportMethod(content)).toBe('dbml');
        });

        it('should detect quoted names, aliases and settings', () => {
            for (const content of [
                'Table "public"."user list" {\n  "id" bigint [pk, increment]\n}',
                'Table shop.orders as o [headercolor: #3498db] {\n  id int\n}',
                'table orders\n{\n  id int\n}',
                'Enum "public"."order status" {\n  "new"\n}',
                'Ref fk_orders: "orders"."user_id" > "users"."id" [delete: cascade]',
                'Ref {\n  orders.user_id > users.id\n}',
            ]) {
                expect(detectImportMethod(content), content).toBe('dbml');
            }
        });

        it('should not take a column named pk for DBML', () => {
            const content =
                'CREATE TABLE [dbo].[keys] (\n  [pk] int NOT NULL,\n  [ref] int\n);';
            expect(detectImportMethod(content)).toBe('ddl');
        });

        it('should not take JSON in a script for DBML', () => {
            const content =
                "CREATE\nTABLE settings (\n  value json DEFAULT '{}'\n);";
            expect(detectImportMethod(content)).toBe('ddl');
        });

        it('should prioritize DBML over SQL when both patterns exist', () => {
            const content = `CREATE TABLE test (id int);
Table users {
  id int [pk]
}`;
            expect(detectImportMethod(content)).toBe('dbml');
        });
    });

    describe('SQL DDL detection', () => {
        it('should detect CREATE TABLE statement', () => {
            const content = `CREATE TABLE users (
  id INT PRIMARY KEY,
  name VARCHAR(255)
);`;
            expect(detectImportMethod(content)).toBe('ddl');
        });

        it('should detect ALTER TABLE statement', () => {
            const content = `ALTER TABLE users ADD COLUMN email VARCHAR(255);`;
            expect(detectImportMethod(content)).toBe('ddl');
        });

        it('should detect DROP TABLE statement', () => {
            const content = `DROP TABLE IF EXISTS users;`;
            expect(detectImportMethod(content)).toBe('ddl');
        });

        it('should detect CREATE INDEX statement', () => {
            const content = `CREATE INDEX idx_users_email ON users(email);`;
            expect(detectImportMethod(content)).toBe('ddl');
        });

        it('should detect multiple DDL statements', () => {
            const content = `CREATE TABLE users (id INT);
CREATE TABLE posts (id INT);
ALTER TABLE posts ADD CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES users(id);`;
            expect(detectImportMethod(content)).toBe('ddl');
        });

        it('should detect DDL case-insensitively', () => {
            const content = `create table users (id int);`;
            expect(detectImportMethod(content)).toBe('ddl');
        });
    });

    it.each([
        'create or replace TABLE USERS (\n\tID NUMBER(38,0)\n);',
        'CREATE GLOBAL TEMPORARY TABLE users (id NUMBER);',
        'CREATE MATERIALIZED VIEW totals AS SELECT 1;',
        'CREATE UNIQUE INDEX users_email ON users (email);',
    ])('should detect words between CREATE and the object: %s', (content) => {
        expect(detectImportMethod(content)).toBe('ddl');
    });

    describe('JSON detection', () => {
        it('should detect JSON object', () => {
            const content = `{
  "tables": [],
  "relationships": []
}`;
            expect(detectImportMethod(content)).toBe('query');
        });

        it('should detect JSON array', () => {
            const content = `[
  {"name": "users"},
  {"name": "posts"}
]`;
            expect(detectImportMethod(content)).toBe('query');
        });

        it('should detect minified JSON', () => {
            const content = `{"tables":[],"relationships":[]}`;
            expect(detectImportMethod(content)).toBe('query');
        });

        it('should detect JSON with whitespace', () => {
            const content = `   {
    "data": true
}   `;
            expect(detectImportMethod(content)).toBe('query');
        });
    });

    describe('query results with SQL or DBML inside', () => {
        const result = JSON.stringify({
            database_name: 'shop',
            tables: [
                {
                    table: 'users',
                    sql: 'CREATE TABLE users (id INTEGER PRIMARY KEY)',
                    comment: 'See the note [pk] in\nTable users {',
                },
            ],
        });
        const cell = `"${result.replace(/"/g, '""')}"`;

        it.each([
            ['as it is', result],
            ['formatted', JSON.stringify(JSON.parse(result), null, 4)],
            ['in a list', `[{"metadata_json_to_import": ${result}}]`],
            [
                'as text in a list',
                JSON.stringify([{ metadata_json_to_import: result }]),
            ],
            ['as a cell of a CSV file', cell],
            ['as a CSV file', `metadata_json_to_import\n${cell}\n`],
            [
                'as psql prints it',
                ` metadata_json_to_import \n-----------\n ${result}\n(1 row)\n`,
            ],
            [
                'as mysql prints it',
                `+-----+\n| metadata_json_to_import |\n+-----+\n| ${result} |\n+-----+\n1 row in set (0.01 sec)`,
            ],
            ['cut off', result.slice(0, -40)],
        ])('should detect a result %s', (_, content) => {
            expect(content).toContain('CREATE TABLE');
            expect(detectImportMethod(content)).toBe('query');
        });

        it('should still detect scripts with JSON inside', () => {
            const table = 'CREATE TABLE users (id int)';
            expect(detectImportMethod(`/* {"app": "dbt"} */ ${table}`)).toBe(
                'ddl'
            );
            expect(detectImportMethod(`-- {"tables": 1}\n${table}`)).toBe(
                'ddl'
            );
            expect(
                detectImportMethod(
                    `${table};\nINSERT INTO logs VALUES ('{"tables": []}')`
                )
            ).toBe('ddl');
            expect(
                detectImportMethod(`// {"tables": 1}\nTable users {\n}`)
            ).toBe('dbml');
        });
    });

    describe('edge cases', () => {
        it('should return null for empty content', () => {
            expect(detectImportMethod('')).toBeNull();
            expect(detectImportMethod('   ')).toBeNull();
            expect(detectImportMethod('\n\n')).toBeNull();
        });

        it('should return null for unrecognized content', () => {
            const content = `This is just some random text
that doesn't match any pattern`;
            expect(detectImportMethod(content)).toBeNull();
        });

        it('should handle content with special characters', () => {
            const content = `Table users {
  name varchar // Special chars: áéíóú
}`;
            expect(detectImportMethod(content)).toBe('dbml');
        });

        it('should handle malformed JSON gracefully', () => {
            const content = `{ "incomplete": `;
            expect(detectImportMethod(content)).toBeNull();
        });
    });
});
