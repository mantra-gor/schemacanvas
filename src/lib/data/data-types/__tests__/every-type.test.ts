// @vitest-environment node
/**
 * Every type the app offers, in every database: a column of that type is
 * exported and imported again and must be the same column.
 */
import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import type { DBField } from '@/lib/domain/db-field';
import type { Diagram } from '@/lib/domain/diagram';
import { exportSQL } from '@/lib/data/sql-export/export-sql-script';
import { sqlImportToDiagramWithWarnings } from '@/lib/data/sql-import';
import {
    dataTypeMap,
    getPreferredSynonym,
    type DataTypeData,
} from '../data-types';

const databases = Object.values(DatabaseType).filter(
    (type) => type !== DatabaseType.GENERIC
);

const diagramWith = (databaseType: DatabaseType, field: DBField): Diagram => {
    const [number] = dataTypeMap[databaseType].filter(({ id }) =>
        ['int', 'int32', 'int64', 'number'].includes(id)
    );
    return {
        id: 'diagram',
        name: 'types',
        databaseType,
        tables: [
            {
                id: 'items',
                name: 'items',
                x: 0,
                y: 0,
                color: '#fff',
                isView: false,
                createdAt: 0,
                indexes: [],
                fields: [
                    {
                        ...field,
                        id: 'key',
                        name: 'id',
                        type: { id: number.id, name: number.name },
                        primaryKey: true,
                        nullable: false,
                        characterMaximumLength: null,
                        precision: null,
                        scale: null,
                    },
                    field,
                ],
            },
        ],
        relationships: [],
        dependencies: [],
        customTypes: [],
        createdAt: new Date(0),
        updatedAt: new Date(0),
    };
};

/** The type alone, and with the sizes it can have */
const variantsOf = ({ id, name, fieldAttributes }: DataTypeData): DBField[] => {
    const field: DBField = {
        id: 'val',
        name: 'val',
        type: { id, name },
        primaryKey: false,
        unique: false,
        nullable: true,
        createdAt: 0,
    };
    return [
        field,
        ...(fieldAttributes?.hasCharMaxLength
            ? [{ ...field, characterMaximumLength: '20' }]
            : []),
        ...(fieldAttributes?.precision
            ? [{ ...field, precision: 8, scale: 2 }]
            : []),
    ];
};

const nameOf = (field: DBField, databaseType: DatabaseType): string => {
    const { name } = field.type;
    const type = getPreferredSynonym(name, databaseType)?.name ?? name;
    const sizes = [
        field.characterMaximumLength,
        field.precision,
        field.scale,
    ].filter((size) => size !== undefined && size !== null);
    return `${type.toLowerCase()}${sizes.length ? `(${sizes.join(',')})` : ''}${field.isArray ? '[]' : ''}`;
};

/**
 * Types that cannot be written without more details, so the export has to
 * choose: a length the database demands, or text for an enum without values.
 */
const expected: Partial<Record<DatabaseType, Record<string, string>>> = {
    [DatabaseType.POSTGRESQL]: { enum: 'text', 'user-defined': 'text' },
    [DatabaseType.COCKROACHDB]: { enum: 'text', 'user-defined': 'text' },
    [DatabaseType.MYSQL]: {
        varchar: 'varchar(255)',
        varbinary: 'varbinary(255)',
        enum: 'varchar(255)',
        set: 'varchar(255)',
    },
    [DatabaseType.MARIADB]: {
        varchar: 'varchar(255)',
        varbinary: 'varbinary(255)',
        enum: 'varchar(255)',
        set: 'varchar(255)',
    },
    [DatabaseType.SQL_SERVER]: {
        varchar: 'varchar(255)',
        nvarchar: 'nvarchar(255)',
        varbinary: 'varbinary(255)',
    },
    [DatabaseType.SQLITE]: { null: 'blob' },
    [DatabaseType.CLICKHOUSE]: {
        fixedstring: 'fixedstring(255)',
        enum: 'string',
        enum8: 'string',
        enum16: 'string',
        set: 'string[]',
        // Only valid with the types they are made of
        aggregatefunction: 'string',
        lowcardinality: 'lowcardinality(string)',
        map: 'map(string, string)',
        nested: 'string',
        object: 'string',
        simpleaggregatefunction: 'string',
        // Not for columns
        expression: 'string',
        interval: 'string',
        nothing: 'string',
    },
    [DatabaseType.ORACLE]: {
        varchar2: 'varchar2(255)',
        nvarchar2: 'nvarchar2(255)',
        raw: 'raw(255)',
    },
};

describe('every type survives export and import', () => {
    it.each(databases)('%s', async (databaseType) => {
        const changed: Record<string, string> = {};
        for (const type of dataTypeMap[databaseType]) {
            for (const field of variantsOf(type)) {
                const { sql } = exportSQL(
                    diagramWith(databaseType, field),
                    databaseType
                );
                const { diagram } = await sqlImportToDiagramWithWarnings({
                    sqlContent: sql,
                    sourceDatabaseType: databaseType,
                    targetDatabaseType: databaseType,
                });
                const before = nameOf(field, databaseType);
                const after = nameOf(
                    diagram.tables![0].fields[1],
                    databaseType
                );
                if (after !== before) changed[before] = after;
            }
        }
        expect(changed).toEqual(expected[databaseType] ?? {});
    });
});

/** Common names of types across all databases */
const foreignNames = `
    datetime; datetime2; nvarchar; varchar2; number; int unsigned; tinyint;
    mediumtext; longtext; blob; uniqueidentifier; bytea; timestamptz; jsonb;
    string; int64; float64; bool; boolean; uuid; serial; double; clob; bit;
    money; foo; ltree; dbo.Flag; MyType; citext; hstore; year; enum; image;
    timestamp_ntz; variant; lowcardinality(string); inet; decimal; real`
    .split(';')
    .map((name) => name.trim());

describe('names of other databases', () => {
    it.each(databases)('%s gets types it knows', async (databaseType) => {
        const lines = foreignNames.map((name) => {
            const [field] = variantsOf({ id: name.replace(/ /g, '_'), name });
            const { sql, warnings } = exportSQL(
                diagramWith(databaseType, field),
                databaseType
            );
            const [, type] =
                /^\s*["`[]?val["`\]]?\s+(.*?),?$/im.exec(sql) ?? [];
            const hasWarning = warnings.some((text) => /\bval\b/.test(text));
            return `${name}  ->  ${type}${hasWarning ? '  (with a warning)' : ''}`;
        });
        await expect(`${lines.join('\n')}\n`).toMatchFileSnapshot(
            `./__goldens__/foreign.${databaseType}.txt`
        );
    });
});
