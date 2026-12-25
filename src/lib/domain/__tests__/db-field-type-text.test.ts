import { describe, expect, it } from 'vitest';
import { DatabaseType } from '../database-type';
import { getFieldTypeText, getShortTypeName, type DBField } from '../db-field';

const field = (name: string, attributes: Partial<DBField> = {}): DBField => ({
    id: 'field',
    name: 'field',
    type: { id: name.split(/[ (]/)[0], name },
    primaryKey: false,
    unique: false,
    nullable: true,
    createdAt: 0,
    ...attributes,
});

describe('getFieldTypeText', () => {
    it.each<[string, DatabaseType, DBField]>([
        ['int', DatabaseType.MYSQL, field('int')],
        ['int unsigned', DatabaseType.MYSQL, field('int unsigned')],
        [
            'decimal(10, 2) unsigned zerofill',
            DatabaseType.MYSQL,
            field('decimal unsigned zerofill', { precision: 10, scale: 2 }),
        ],
        [
            'varchar(80)[]',
            DatabaseType.POSTGRESQL,
            field('varchar', { characterMaximumLength: '80', isArray: true }),
        ],
        ['datetime(3)', DatabaseType.MYSQL, field('datetime(3)')],
        [
            'double precision',
            DatabaseType.POSTGRESQL,
            field('double precision'),
        ],
    ])('%s', (text, databaseType, dbField) => {
        expect(getFieldTypeText(dbField, databaseType)).toBe(text);
    });
});

describe('getShortTypeName', () => {
    it.each([
        ['double precision', 'double', 'double'],
        ['int unsigned', 'int', 'int'],
        ['datetime(3)', 'datetime', 'datetime(3)'],
        ["datetime64(3, 'UTC')", 'datetime64', "datetime64(3, 'UTC')"],
        ['timestamp(3) with time zone', 'timestamp', 'timestamp(3)'],
        ['text', 'text', 'text'],
    ])('%s', (name, short, withArguments) => {
        expect(getShortTypeName(name, { withArguments: false })).toBe(short);
        expect(getShortTypeName(name, { withArguments: true })).toBe(
            withArguments
        );
    });
});
