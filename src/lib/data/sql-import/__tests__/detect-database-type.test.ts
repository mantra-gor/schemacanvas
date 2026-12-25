// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import { detectDatabaseType } from '../detect-database-type';

const folders = ['./fixtures/', '../../import-metadata/__tests__/fixtures/'];
const scripts = folders.flatMap((folder) => {
    const path = fileURLToPath(new URL(folder, import.meta.url));
    return readdirSync(path)
        .filter((file) => file.endsWith('.sql'))
        .map((file) => ({ file, sql: readFileSync(path + file, 'utf8') }));
});

describe('detectDatabaseType', () => {
    it.each(scripts)('knows $file', ({ file, sql }) => {
        expect(detectDatabaseType(sql)).toBe(file.split('.').at(-2));
    });

    const PLAIN = `
        CREATE TABLE customers (
            id INTEGER NOT NULL PRIMARY KEY,
            name VARCHAR(100) DEFAULT 'none',
            total DECIMAL(10, 2) CHECK (total >= 0)
        );
        CREATE TABLE orders (
            id INTEGER NOT NULL,
            customer_id INTEGER REFERENCES customers (id) ON DELETE CASCADE,
            created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT pk_orders PRIMARY KEY (id)
        );
        CREATE INDEX idx_customer ON orders (customer_id);
        CREATE VIEW big AS SELECT id FROM orders WHERE id > 100;`;

    it('says nothing about standard SQL', () => {
        expect(detectDatabaseType(PLAIN)).toBeNull();
        expect(
            detectDatabaseType(`BEGIN;\n${PLAIN}\nINSERT INTO customers VALUES
                (1, 'x', 2);\nCOMMIT;`)
        ).toBeNull();
        expect(detectDatabaseType('')).toBeNull();
        expect(detectDatabaseType('no SQL at all')).toBeNull();
    });

    it.each<[string, DatabaseType, string]>([
        [
            'PostgreSQL with a transaction',
            DatabaseType.POSTGRESQL,
            `BEGIN;
            CREATE TABLE users (id SERIAL PRIMARY KEY, data JSONB);
            COMMIT;`,
        ],
        [
            'PostgreSQL with a function and a trigger',
            DatabaseType.POSTGRESQL,
            `CREATE TABLE users (id int, changed timestamptz);
            CREATE FUNCTION touch() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN
                NEW.changed = now();
                RETURN NEW;
            END;
            $$;
            CREATE TRIGGER touch BEFORE UPDATE ON users
                FOR EACH ROW EXECUTE FUNCTION touch();`,
        ],
        [
            'PostgreSQL with a procedure',
            DatabaseType.POSTGRESQL,
            `CREATE TABLE users (id BIGSERIAL);
            CREATE PROCEDURE clean() LANGUAGE SQL AS $$ DELETE FROM users $$;`,
        ],
        [
            'MySQL with a trigger',
            DatabaseType.MYSQL,
            `CREATE TABLE users (id INT AUTO_INCREMENT PRIMARY KEY, n INT);
            DELIMITER $$
            CREATE TRIGGER count_up BEFORE INSERT ON users FOR EACH ROW
            BEGIN
                SET NEW.n = 1;
            END$$
            DELIMITER ;`,
        ],
        [
            'MySQL with a procedure and a transaction',
            DatabaseType.MYSQL,
            `START TRANSACTION;
            CREATE TABLE \`users\` (\`id\` int unsigned, KEY \`k\` (\`id\`));
            CREATE PROCEDURE clean() BEGIN DELETE FROM users; END;
            COMMIT;`,
        ],
        [
            'MySQL that shows itself only by backticks',
            DatabaseType.MYSQL,
            'CREATE TABLE `users` (`id` INT, `name` VARCHAR(20));',
        ],
        [
            'SQLite with a trigger',
            DatabaseType.SQLITE,
            `CREATE TABLE users (id INTEGER PRIMARY KEY, n INT);
            CREATE TRIGGER count_up AFTER INSERT ON users WHEN new.n > 0 BEGIN
                UPDATE users SET n = n + 1;
            END;`,
        ],
        [
            'SQLite with AUTOINCREMENT',
            DatabaseType.SQLITE,
            'CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT);',
        ],
        [
            'Snowflake with AUTOINCREMENT',
            DatabaseType.SNOWFLAKE,
            'CREATE TABLE users (id NUMBER(38,0) AUTOINCREMENT START 1 INCREMENT 1);',
        ],
        [
            'SQL Server',
            DatabaseType.SQL_SERVER,
            `CREATE TABLE [dbo].[users] ([id] int IDENTITY(1,1), [name] nvarchar(50));
            GO
            CREATE TRIGGER touch ON users AFTER INSERT AS BEGIN
                SET NOCOUNT ON;
            END;
            GO`,
        ],
        [
            'Oracle with a trigger',
            DatabaseType.ORACLE,
            `CREATE TABLE users (id NUMBER, name VARCHAR2(50));
            CREATE TRIGGER new_id BEFORE INSERT ON users FOR EACH ROW
            BEGIN
                :NEW.id := users_seq.NEXTVAL;
            END;
            /`,
        ],
        [
            'CockroachDB',
            DatabaseType.COCKROACHDB,
            'CREATE TABLE users (id INT8 DEFAULT unique_rowid(), n INT8 DEFAULT 1:::INT8);',
        ],
        [
            'MariaDB',
            DatabaseType.MARIADB,
            "CREATE TABLE `users` (`data` longtext DEFAULT NULL CHECK (json_valid(`data`))) COMMENT = 'x';",
        ],
        [
            'BigQuery',
            DatabaseType.BIGQUERY,
            'CREATE TABLE `my-project.shop.users` (id INT64, tags ARRAY<STRING>);',
        ],
        [
            'ClickHouse',
            DatabaseType.CLICKHOUSE,
            'CREATE TABLE users (id UInt64, name Nullable(String)) ENGINE = MergeTree ORDER BY id;',
        ],
    ])('knows %s', (_, databaseType, sql) => {
        expect(detectDatabaseType(sql)).toBe(databaseType);
    });

    it.each([
        ['a line comment', '-- moved from MySQL: ENGINE=InnoDB AUTO_INCREMENT'],
        ['a line comment of MySQL', '# was [dbo].[users] with IDENTITY(1,1)'],
        ['a block comment', '/* PRAGMA foreign_keys;\nVARCHAR2(20) :: */'],
        ['a string', "INSERT INTO t VALUES ('it''s ENGINE=InnoDB; x::int');"],
        ['a string with \\', "INSERT INTO t VALUES ('it\\'s AUTO_INCREMENT');"],
        ['a quoted name', 'CREATE TABLE "serial AUTO_INCREMENT" (id INT);'],
        ['a longer word', 'CREATE TABLE my_auto_increment (serial_no INT);'],
    ])('is not misled by %s', (_, text) => {
        expect(detectDatabaseType(`${text}\n${PLAIN}`)).toBeNull();
        expect(
            detectDatabaseType(`${text}\nCREATE TABLE u (id SERIAL, a INT[]);`)
        ).toBe(DatabaseType.POSTGRESQL);
    });

    it('reads what MySQL runs in its comments', () => {
        expect(
            detectDatabaseType('/*!40101 SET NAMES utf8 */;\nDROP TABLE a;')
        ).toBe(DatabaseType.MYSQL);
    });

    it('goes by the weight of the signs, not by their order', () => {
        expect(
            detectDatabaseType(`CREATE TABLE a (id SERIAL, t TIMESTAMPTZ);
                CREATE TABLE b (n INT UNSIGNED);`)
        ).toBe(DatabaseType.POSTGRESQL);
    });

    // It takes 0.2 seconds at most; the limit is for computers that are busy
    it.each([
        ['tables', 'CREATE TABLE a (\n  id INTEGER,\n  n VARCHAR(9)\n);\n'],
        ['rows', "INSERT INTO t VALUES (1, 'it''s a name', 'x\\'y');\n"],
        ['open quotes', '\' " ` '],
        ['open brackets', '[a '],
        ['open comments', '/* '],
        ['blank lines', '\n'],
    ])('reads 5 MB of %s fast', (_, text) => {
        const sql = text.repeat(Math.ceil(5_000_000 / text.length));
        const start = performance.now();
        detectDatabaseType(sql);
        expect(performance.now() - start).toBeLessThan(3000);
    });
});
