import { describe, it, expect } from 'vitest';
import { fromPostgres } from '../postgresql';
import { importScript } from '../../../__tests__/describe-diagram';
import { DatabaseType } from '@/lib/domain/database-type';

describe('Activities table import - PostgreSQL specific types', () => {
    it('should correctly parse the activities table with PostgreSQL-specific types', async () => {
        const sql = `
CREATE TABLE public.activities (
  id serial4 NOT NULL,
  user_id int4 NOT NULL,
  workflow_id int4 NULL,
  task_id int4 NULL,
  "action" character varying(50) NOT NULL,
  description text NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL,
  is_read bool DEFAULT false NOT NULL,
  CONSTRAINT activities_pkey PRIMARY KEY (id)
);`;

        const { lines, warnings } = await importScript(
            sql,
            DatabaseType.POSTGRESQL
        );

        expect(lines).toEqual([
            'TABLE public.activities',
            '  id serial NOT NULL PK INCREMENT',
            '  user_id int NOT NULL',
            '  workflow_id int',
            '  task_id int',
            '  action varchar(50) NOT NULL',
            '  description text NOT NULL',
            '  created_at timestamp NOT NULL DEFAULT now()',
            '  is_read boolean NOT NULL DEFAULT false',
            '  primary key activities_pkey (id)',
        ]);
        expect(warnings).toEqual([]);
    });

    it('should handle PostgreSQL type aliases correctly', async () => {
        const sql = `
CREATE TABLE type_test (
    id serial4,
    small_id serial2,
    big_id serial8,
    int_col int4,
    small_int smallint,
    big_int int8,
    bool_col bool,
    boolean_col boolean,
    varchar_col character varying(100),
    char_col character(10),
    text_col text,
    timestamp_col timestamp,
    timestamptz_col timestamptz,
    date_col date,
    time_col time,
    json_col json,
    jsonb_col jsonb
);`;

        const result = await fromPostgres(sql);
        const table = result.tables[0];
        const cols = table.columns;

        // Check serial types - preserved as serial, smallserial, bigserial
        expect(cols.find((c) => c.name === 'id')?.type).toBe('serial');
        expect(cols.find((c) => c.name === 'id')?.increment).toBe(true);
        expect(cols.find((c) => c.name === 'small_id')?.type).toBe(
            'smallserial'
        );
        expect(cols.find((c) => c.name === 'small_id')?.increment).toBe(true);
        expect(cols.find((c) => c.name === 'big_id')?.type).toBe('bigserial');
        expect(cols.find((c) => c.name === 'big_id')?.increment).toBe(true);

        // Check integer types - normalized to lowercase
        expect(cols.find((c) => c.name === 'int_col')?.type).toBe('integer');
        expect(cols.find((c) => c.name === 'small_int')?.type).toBe('smallint');
        expect(cols.find((c) => c.name === 'big_int')?.type).toBe('bigint');

        // Check boolean types - normalized to lowercase
        expect(cols.find((c) => c.name === 'bool_col')?.type).toBe('boolean');
        expect(cols.find((c) => c.name === 'boolean_col')?.type).toBe(
            'boolean'
        );

        // Check string types - normalized to lowercase
        expect(cols.find((c) => c.name === 'varchar_col')?.type).toBe(
            'varchar(100)'
        );
        expect(cols.find((c) => c.name === 'char_col')?.type).toBe('char(10)');
        expect(cols.find((c) => c.name === 'text_col')?.type).toBe('text');

        // Check timestamp types - normalized to lowercase
        expect(cols.find((c) => c.name === 'timestamp_col')?.type).toBe(
            'timestamp'
        );
        expect(cols.find((c) => c.name === 'timestamptz_col')?.type).toBe(
            'timestamptz'
        );

        // Check other types - normalized to lowercase
        expect(cols.find((c) => c.name === 'date_col')?.type).toBe('date');
        expect(cols.find((c) => c.name === 'time_col')?.type).toBe('time');
        expect(cols.find((c) => c.name === 'json_col')?.type).toBe('json');
        expect(cols.find((c) => c.name === 'jsonb_col')?.type).toBe('jsonb');
    });
});
