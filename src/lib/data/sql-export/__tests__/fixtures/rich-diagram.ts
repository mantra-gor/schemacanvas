import { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import type { DBTable } from '@/lib/domain/db-table';
import type { DBField } from '@/lib/domain/db-field';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import { DBCustomTypeKind } from '@/lib/domain/db-custom-type';
import { defaultSchemas } from '@/lib/data/default-schemas';

type Kind =
    | 'int'
    | 'bigint'
    | 'text'
    | 'varchar'
    | 'boolean'
    | 'timestamp'
    | 'decimal'
    | 'json'
    | 'uuid';

type TypeSpec = {
    name: string;
    length?: string;
    precision?: number;
    scale?: number;
};

/** The usual name of each kind of column in every dialect. */
const TYPES: Record<DatabaseType, Record<Kind, TypeSpec>> = {
    [DatabaseType.POSTGRESQL]: {
        int: { name: 'int' },
        bigint: { name: 'bigint' },
        text: { name: 'text' },
        varchar: { name: 'varchar', length: '255' },
        boolean: { name: 'boolean' },
        timestamp: { name: 'timestamptz' },
        decimal: { name: 'numeric', precision: 10, scale: 2 },
        json: { name: 'jsonb' },
        uuid: { name: 'uuid' },
    },
    [DatabaseType.COCKROACHDB]: {
        int: { name: 'int' },
        bigint: { name: 'bigint' },
        text: { name: 'text' },
        varchar: { name: 'varchar', length: '255' },
        boolean: { name: 'boolean' },
        timestamp: { name: 'timestamptz' },
        decimal: { name: 'numeric', precision: 10, scale: 2 },
        json: { name: 'jsonb' },
        uuid: { name: 'uuid' },
    },
    [DatabaseType.MYSQL]: {
        int: { name: 'int' },
        bigint: { name: 'bigint' },
        text: { name: 'text' },
        varchar: { name: 'varchar', length: '255' },
        boolean: { name: 'boolean' },
        timestamp: { name: 'datetime' },
        decimal: { name: 'decimal', precision: 10, scale: 2 },
        json: { name: 'json' },
        uuid: { name: 'char', length: '36' },
    },
    [DatabaseType.MARIADB]: {
        int: { name: 'int' },
        bigint: { name: 'bigint' },
        text: { name: 'text' },
        varchar: { name: 'varchar', length: '255' },
        boolean: { name: 'boolean' },
        timestamp: { name: 'datetime' },
        decimal: { name: 'decimal', precision: 10, scale: 2 },
        json: { name: 'json' },
        uuid: { name: 'uuid' },
    },
    [DatabaseType.SQL_SERVER]: {
        int: { name: 'int' },
        bigint: { name: 'bigint' },
        text: { name: 'nvarchar', length: 'max' },
        varchar: { name: 'nvarchar', length: '255' },
        boolean: { name: 'bit' },
        timestamp: { name: 'datetime2' },
        decimal: { name: 'decimal', precision: 10, scale: 2 },
        json: { name: 'json' },
        uuid: { name: 'uniqueidentifier' },
    },
    [DatabaseType.SQLITE]: {
        int: { name: 'integer' },
        bigint: { name: 'integer' },
        text: { name: 'text' },
        varchar: { name: 'varchar', length: '255' },
        boolean: { name: 'boolean' },
        timestamp: { name: 'timestamp' },
        decimal: { name: 'decimal', precision: 10, scale: 2 },
        json: { name: 'json' },
        uuid: { name: 'text' },
    },
    [DatabaseType.CLICKHOUSE]: {
        int: { name: 'int32' },
        bigint: { name: 'int64' },
        text: { name: 'string' },
        varchar: { name: 'string' },
        boolean: { name: 'bool' },
        timestamp: { name: 'datetime64' },
        decimal: { name: 'decimal', precision: 10, scale: 2 },
        json: { name: 'json' },
        uuid: { name: 'uuid' },
    },
    [DatabaseType.ORACLE]: {
        int: { name: 'NUMBER', precision: 10 },
        bigint: { name: 'NUMBER', precision: 19 },
        text: { name: 'CLOB' },
        varchar: { name: 'VARCHAR2', length: '255' },
        boolean: { name: 'BOOLEAN' },
        timestamp: { name: 'TIMESTAMP WITH TIME ZONE' },
        decimal: { name: 'NUMBER', precision: 10, scale: 2 },
        json: { name: 'JSON' },
        uuid: { name: 'RAW', length: '16' },
    },
    [DatabaseType.SNOWFLAKE]: {
        int: { name: 'integer' },
        bigint: { name: 'number', precision: 19, scale: 0 },
        text: { name: 'varchar' },
        varchar: { name: 'varchar', length: '255' },
        boolean: { name: 'boolean' },
        timestamp: { name: 'timestamp_tz' },
        decimal: { name: 'number', precision: 10, scale: 2 },
        json: { name: 'variant' },
        uuid: { name: 'varchar', length: '36' },
    },
    [DatabaseType.BIGQUERY]: {
        int: { name: 'int64' },
        bigint: { name: 'int64' },
        text: { name: 'string' },
        varchar: { name: 'string', length: '255' },
        boolean: { name: 'bool' },
        timestamp: { name: 'timestamp' },
        decimal: { name: 'numeric', precision: 10, scale: 2 },
        json: { name: 'json' },
        uuid: { name: 'string' },
    },
    [DatabaseType.GENERIC]: {
        int: { name: 'int' },
        bigint: { name: 'bigint' },
        text: { name: 'text' },
        varchar: { name: 'varchar', length: '255' },
        boolean: { name: 'boolean' },
        timestamp: { name: 'timestamp' },
        decimal: { name: 'decimal', precision: 10, scale: 2 },
        json: { name: 'json' },
        uuid: { name: 'uuid' },
    },
};

export const ALL_DIALECTS = Object.values(DatabaseType);

/**
 * One diagram with every structure the exporters must handle: composite
 * primary and foreign keys, a self reference, a circular reference, a
 * many-to-many relationship, an enum, quoted defaults, reserved-word and
 * spaced names, comments, a view and CHECK constraints.
 */
export const buildRichDiagram = (source: DatabaseType): Diagram => {
    const types = TYPES[source];
    const mainSchema = defaultSchemas[source];
    const salesSchema = source === DatabaseType.SQLITE ? undefined : 'sales';
    let counter = 0;
    const field = (
        name: string,
        kind: Kind | { custom: string },
        extra: Partial<DBField> = {}
    ): DBField => {
        const spec =
            typeof kind === 'string' ? types[kind] : { name: kind.custom };
        return {
            id: `${name}-${++counter}`,
            name,
            type: {
                id: spec.name.toLowerCase().replace(/ /g, '_'),
                name: spec.name,
            },
            primaryKey: false,
            unique: false,
            nullable: true,
            createdAt: 0,
            ...('length' in spec && spec.length
                ? { characterMaximumLength: spec.length }
                : {}),
            ...('precision' in spec && spec.precision
                ? { precision: spec.precision }
                : {}),
            ...('scale' in spec && spec.scale !== undefined
                ? { scale: spec.scale }
                : {}),
            ...extra,
        };
    };
    const table = (
        id: string,
        name: string,
        fields: DBField[],
        extra: Partial<DBTable> = {}
    ): DBTable => ({
        id,
        name,
        schema: mainSchema,
        x: 0,
        y: 0,
        fields,
        indexes: [],
        color: '#ccc',
        isView: false,
        createdAt: 0,
        ...extra,
    });

    const userId = field('id', 'bigint', {
        primaryKey: true,
        nullable: false,
        increment: true,
    });
    const userEmail = field('e-mail', 'varchar', {
        unique: true,
        nullable: false,
    });
    const userManager = field('manager_id', 'bigint');
    const userDepartment = field('department_id', 'int');
    const user = table(
        't-user',
        'user',
        [
            userId,
            userEmail,
            field('full name', 'text', {
                comments: `The user's "name" -- */ with quotes\nand a second line`,
            }),
            field(
                'status',
                { custom: 'user_status' },
                {
                    nullable: false,
                    default: "'active'",
                }
            ),
            field('is_admin', 'boolean', { nullable: false, default: 'false' }),
            field('created_at', 'timestamp', {
                nullable: false,
                default: 'CURRENT_TIMESTAMP',
            }),
            field('balance', 'decimal', { nullable: false, default: '0' }),
            field('profile', 'json'),
            field('external_id', 'uuid'),
            userManager,
            userDepartment,
        ],
        {
            comments: "Users of the app; it's */ tricky",
            checkConstraints: [
                { id: 'c1', expression: 'balance >= 0', createdAt: 0 },
            ],
        }
    );

    const departmentId = field('id', 'int', {
        primaryKey: true,
        nullable: false,
    });
    const departmentHead = field('head_user_id', 'bigint');
    const department = table('t-department', 'department', [
        departmentId,
        field('name', 'varchar', { nullable: false }),
        departmentHead,
    ]);

    const orderTenant = field('tenant_id', 'int', {
        primaryKey: true,
        nullable: false,
    });
    const orderId = field('id', 'bigint', {
        primaryKey: true,
        nullable: false,
    });
    const orderUser = field('user_id', 'bigint', { nullable: false });
    const order = table(
        't-order',
        'order',
        [
            orderTenant,
            orderId,
            orderUser,
            field('note', 'varchar', { default: "'it''s new'" }),
            field('total', 'decimal', { nullable: false, default: '0' }),
        ],
        {
            schema: salesSchema,
            indexes: [
                {
                    id: 'i1',
                    name: 'order_user_idx',
                    unique: false,
                    fieldIds: [orderUser.id],
                    createdAt: 0,
                },
            ],
        }
    );

    const itemTenant = field('tenant_id', 'int', {
        primaryKey: true,
        nullable: false,
    });
    const itemOrder = field('order_id', 'bigint', {
        primaryKey: true,
        nullable: false,
    });
    const item = table(
        't-item',
        'order item',
        [
            itemTenant,
            itemOrder,
            field('line', 'int', { primaryKey: true, nullable: false }),
            field('qty', 'int', { nullable: false, default: '1' }),
        ],
        {
            schema: salesSchema,
            checkConstraints: [
                { id: 'c2', expression: 'qty > 0', createdAt: 0 },
            ],
        }
    );

    const tagId = field('id', 'int', { primaryKey: true, nullable: false });
    const tag = table('t-tag', 'tag', [
        tagId,
        field('label', 'varchar', { nullable: false, unique: true }),
    ]);

    const view = table('t-view', 'active_users', [field('id', 'bigint')], {
        isView: true,
    });

    const rel = (
        id: string,
        name: string,
        source: [DBTable, DBField],
        target: [DBTable, DBField],
        cardinality: [
            DBRelationship['sourceCardinality'],
            DBRelationship['targetCardinality'],
        ],
        extra: Partial<DBRelationship> = {}
    ): DBRelationship => ({
        id,
        name,
        sourceTableId: source[0].id,
        sourceFieldId: source[1].id,
        targetTableId: target[0].id,
        targetFieldId: target[1].id,
        sourceCardinality: cardinality[0],
        targetCardinality: cardinality[1],
        createdAt: 0,
        ...extra,
    });

    return {
        id: `rich-${source}`,
        name: 'Rich diagram',
        databaseType: source,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        customTypes: [
            {
                id: 'ct-status',
                name: 'user_status',
                schema: mainSchema,
                kind: DBCustomTypeKind.enum,
                values: ['active', 'blocked', "it's odd"],
            },
        ],
        tables: [user, department, order, item, tag, view],
        relationships: [
            // self reference
            rel(
                'r1',
                'user_manager_fk',
                [user, userId],
                [user, userManager],
                ['one', 'many'],
                { onDelete: 'set null' }
            ),
            // circular pair
            rel(
                'r2',
                'user_department_fk',
                [department, departmentId],
                [user, userDepartment],
                ['one', 'many']
            ),
            rel(
                'r3',
                'department_head_fk',
                [user, userId],
                [department, departmentHead],
                ['one', 'many']
            ),
            rel(
                'r4',
                'order_user_fk',
                [user, userId],
                [order, orderUser],
                ['one', 'many'],
                { onDelete: 'cascade' }
            ),
            // composite foreign key: two rows with one name
            rel(
                'r5',
                'order_item_order_fk',
                [order, orderTenant],
                [item, itemTenant],
                ['one', 'many'],
                { onDelete: 'cascade', onUpdate: 'cascade' }
            ),
            rel(
                'r6',
                'order_item_order_fk',
                [order, orderId],
                [item, itemOrder],
                ['one', 'many'],
                { onDelete: 'cascade', onUpdate: 'cascade' }
            ),
            // many-to-many
            rel(
                'r7',
                'user_tags',
                [user, userId],
                [tag, tagId],
                ['many', 'many']
            ),
        ],
    };
};
