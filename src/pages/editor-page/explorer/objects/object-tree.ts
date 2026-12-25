import type { ObjectKind } from '@/components/object-chip/object-icons';
import type { InspectedObject } from '@/context/layout-context/layout-context';
import { defaultSchemas } from '@/lib/data/default-schemas';
import type { Area } from '@/lib/domain/area';
import type { DatabaseType } from '@/lib/domain/database-type';
import {
    DBCustomTypeKind,
    type DBCustomType,
} from '@/lib/domain/db-custom-type';
import type { DBDependency } from '@/lib/domain/db-dependency';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import { schemaNameToSchemaId } from '@/lib/domain/db-schema';
import type { DBTable } from '@/lib/domain/db-table';
import type { DiagramFilter } from '@/lib/domain/diagram-filter/diagram-filter';
import { filterTable } from '@/lib/domain/diagram-filter/filter';
import type { Note } from '@/lib/domain/note';
import { groupByForeignKey } from '@/lib/relationships/relationship-utils';
import {
    compareByOrder,
    compareNames,
    type OrderedItem,
} from '@/lib/utils/ordering';
import { getForeignKeySide } from '@/pages/editor-page/inspector/foreign-keys';

/** What the list of objects contains, worked out from the diagram. */

export const OBJECT_SORTS = ['custom', 'name_asc', 'name_desc'] as const;
export type ObjectSort = (typeof OBJECT_SORTS)[number];

export const TABLE_GROUPINGS = ['none', 'schema', 'area'] as const;
export type TableGrouping = (typeof TABLE_GROUPINGS)[number];

export type SectionId =
    | 'tables'
    | 'views'
    | 'relationships'
    | 'areas'
    | 'notes'
    | 'customTypes';

export interface ObjectRow {
    key: string;
    kind: ObjectKind;
    id: string;
    /** What the line shows. Empty if the object has no name. */
    name: string;
    color?: string;
    /** The schema, or the table that a foreign key refers to. */
    detail?: string;
    /** What the search found, if the line does not show it otherwise. */
    match?: string;
    /** The name of a relationship, whose line shows its column instead. */
    constraintName?: string;
    /** One line stands for all relationships of a composite foreign key. */
    memberIds?: string[];
    /** How much is in the object, and of what. */
    count?: number;
    unit?: 'columns' | 'tables' | 'values' | 'fields';
    /** The tables to show or hide with this row. Notes and types have none. */
    tableIds: string[];
    isHidden: boolean;
}

export interface RowGroup {
    key: string;
    /** Undefined: these tables have no schema, or are outside of all areas. */
    name?: string;
    rows: ObjectRow[];
    hiddenCount: number;
}

export interface ObjectSection {
    id: SectionId;
    key: string;
    /** `none`: there is at most one group, and it has no heading. */
    grouping: TableGrouping;
    groups: RowGroup[];
    count: number;
    hiddenCount: number;
}

export interface ObjectTreeOptions {
    tables: DBTable[];
    relationships: DBRelationship[];
    dependencies: DBDependency[];
    areas: Area[];
    notes: Note[];
    /** Undefined: the database does not know custom types. */
    customTypes: DBCustomType[] | undefined;
    databaseType: DatabaseType;
    hiddenTableIds: ReadonlySet<string>;
    search: string;
    sort: ObjectSort;
    grouping: TableGrouping;
}

/** A view is a table here, as it is in the inspector. */
export const toInspectedObject = ({
    kind,
    id,
}: Pick<ObjectRow, 'kind' | 'id'>): InspectedObject => ({
    kind: kind === 'view' ? 'table' : kind,
    id,
});

/** A relationship is hidden together with a table, never on its own. */
export const canBeHidden = ({ kind, tableIds }: ObjectRow): boolean =>
    tableIds.length > 0 && kind !== 'relationship' && kind !== 'dependency';

export const getObjectKey = ({ kind, id }: InspectedObject): string =>
    `${kind}:${id}`;

export const getSectionKey = (id: SectionId): string => `section:${id}`;

/** The key of the line that an object has in the tree. */
export const getRowKey = (
    sections: ObjectSection[],
    object: InspectedObject
): string => {
    const row = sections
        .flatMap(({ groups }) => groups.flatMap(({ rows }) => rows))
        .find(({ memberIds }) => memberIds?.includes(object.id));
    return row?.key ?? getObjectKey(object);
};

/** The tables that the canvas does not show. */
export const getHiddenTableIds = ({
    tables,
    filter,
    showDBViews,
    databaseType,
}: {
    tables: DBTable[];
    filter: DiagramFilter | undefined;
    showDBViews: boolean;
    databaseType: DatabaseType;
}): Set<string> => {
    const options = { defaultSchema: defaultSchemas[databaseType] };
    return new Set(
        tables
            .filter(
                (table) =>
                    (table.isView && !showDBViews) ||
                    !filterTable({ table, filter, options })
            )
            .map((table) => table.id)
    );
};

export const sortObjects = <T extends OrderedItem>(
    objects: T[],
    sort: ObjectSort,
    getName: (object: T) => string
): T[] => {
    const compare = (a: T, b: T) => compareNames(getName(a), getName(b));
    return [...objects].sort((a, b) => {
        switch (sort) {
            case 'custom':
                return compareByOrder(a, b, compare);
            case 'name_asc':
                return compare(a, b);
            case 'name_desc':
                return compare(b, a);
        }
    });
};

interface TableGroup {
    key: string;
    name?: string;
    tables: DBTable[];
}

const groupBySchema = (
    tables: DBTable[],
    defaultSchema: string | undefined
): TableGroup[] => {
    const groups = new Map<string, TableGroup>();
    tables.forEach((table) => {
        const name = table.schema || defaultSchema;
        const key = name ? schemaNameToSchemaId(name) : '';
        const group = groups.get(key) ?? { key, name, tables: [] };
        group.tables.push(table);
        groups.set(key, group);
    });

    // The default schema comes first, as in the other lists of schemas.
    const getRank = ({ name }: TableGroup) =>
        name === undefined ? 2 : name === defaultSchema ? 0 : 1;
    return [...groups.values()].sort(
        (a, b) =>
            getRank(a) - getRank(b) || compareNames(a.name ?? '', b.name ?? '')
    );
};

const groupByArea = (tables: DBTable[], areas: Area[]): TableGroup[] => {
    const groups = new Map<string, TableGroup>(
        areas.map(({ id, name }) => [id, { key: id, name, tables: [] }])
    );
    const outside: TableGroup = { key: '', tables: [] };
    tables.forEach((table) => {
        const group = groups.get(table.parentAreaId ?? '') ?? outside;
        group.tables.push(table);
    });
    return [...groups.values(), outside];
};

const toGroup = (key: string, rows: ObjectRow[], name?: string): RowGroup => ({
    key,
    name,
    rows,
    hiddenCount: rows.filter((row) => row.isHidden).length,
});

const toSection = (
    id: SectionId,
    groups: RowGroup[],
    grouping: TableGrouping = 'none'
): ObjectSection => {
    const filled = groups.filter(({ rows }) => rows.length > 0);
    return {
        id,
        key: getSectionKey(id),
        grouping,
        groups: filled,
        count: filled.reduce((sum, { rows }) => sum + rows.length, 0),
        hiddenCount: filled.reduce((sum, group) => sum + group.hiddenCount, 0),
    };
};

export const buildObjectTree = ({
    tables,
    relationships,
    dependencies,
    areas,
    notes,
    customTypes,
    databaseType,
    hiddenTableIds,
    search,
    sort,
    grouping,
}: ObjectTreeOptions): ObjectSection[] => {
    const query = search.trim().toLowerCase();
    const isFound = (text: string) => text.toLowerCase().includes(query);
    const defaultSchema = defaultSchemas[databaseType];

    // ----- Tables and views -----

    const schemas = new Set(
        tables.map(({ schema }) => schema || defaultSchema)
    );
    const showsSchema = schemas.size > 1 && grouping !== 'schema';

    const toTableRow = (table: DBTable): ObjectRow[] => {
        const isNameFound = isFound(table.name);
        const match = isNameFound
            ? undefined
            : table.fields.find((field) => isFound(field.name))?.name;
        if (!isNameFound && !match) return [];

        return [
            {
                key: getObjectKey({ kind: 'table', id: table.id }),
                kind: table.isView ? 'view' : 'table',
                id: table.id,
                name: table.name,
                color: table.color,
                detail: showsSchema ? table.schema || defaultSchema : undefined,
                match,
                count: table.fields.length,
                unit: 'columns',
                tableIds: [table.id],
                isHidden: hiddenTableIds.has(table.id),
            },
        ];
    };

    const sortedAreas = sortObjects(areas, sort, ({ name }) => name);

    const toTableSection = (id: SectionId, tablesOfSection: DBTable[]) => {
        const sorted = sortObjects(tablesOfSection, sort, ({ name }) => name);
        if (grouping === 'none') {
            return toSection(id, [toGroup(id, sorted.flatMap(toTableRow))]);
        }
        const groups =
            grouping === 'schema'
                ? groupBySchema(sorted, defaultSchema)
                : groupByArea(sorted, sortedAreas);
        return toSection(
            id,
            groups.map((group) =>
                toGroup(
                    `${id}:${grouping}:${group.key}`,
                    group.tables.flatMap(toTableRow),
                    group.name
                )
            ),
            grouping
        );
    };

    // ----- Relationships and dependencies of views -----

    const tableById = new Map(tables.map((table) => [table.id, table]));
    const getTableName = (id: string) => tableById.get(id)?.name ?? '';
    const getColumnName = (tableId: string, fieldId: string) =>
        tableById.get(tableId)?.fields.find(({ id }) => id === fieldId)?.name;

    const toRelationshipRow = (members: DBRelationship[]): ObjectRow => {
        const [relationship] = members;
        const { id, sourceTableId, targetTableId } = relationship;
        const tableIds = [sourceTableId, targetTableId];
        // Many to many has no foreign key: neither end refers to the other
        const side = getForeignKeySide(relationship);
        const [from, to] =
            side === 'target'
                ? (['target', 'source'] as const)
                : (['source', 'target'] as const);
        const fromTableId = relationship[`${from}TableId`];
        const column = getColumnName(
            fromTableId,
            relationship[`${from}FieldId`]
        );
        return {
            key: getObjectKey({ kind: 'relationship', id }),
            kind: 'relationship',
            id,
            name: [getTableName(fromTableId), column].filter(Boolean).join('.'),
            detail: `${side ? '→' : '↔'} ${getTableName(relationship[`${to}TableId`])}`,
            constraintName: relationship.name,
            memberIds: members.map((member) => member.id),
            tableIds,
            isHidden: tableIds.some((tableId) => hiddenTableIds.has(tableId)),
        };
    };

    const toDependencyRow = (dependency: DBDependency): ObjectRow => {
        const { id, tableId, dependentTableId } = dependency;
        const tableIds = [dependentTableId, tableId];
        return {
            key: getObjectKey({ kind: 'dependency', id }),
            kind: 'dependency',
            id,
            name: tableIds.map(getTableName).join(' → '),
            tableIds,
            isHidden: tableIds.some((id) => hiddenTableIds.has(id)),
        };
    };

    const toFoundLine = (row: ObjectRow): ObjectRow[] => {
        const { name, detail = '', constraintName = '' } = row;
        if (isFound(name) || isFound(detail)) return [row];
        return isFound(constraintName)
            ? [{ ...row, match: constraintName }]
            : [];
    };

    const lines = [
        ...sortObjects(
            groupByForeignKey(relationships).map(toRelationshipRow),
            sort,
            ({ name }) => name
        ),
        ...sortObjects(
            dependencies.map(toDependencyRow),
            sort,
            ({ name }) => name
        ),
    ].flatMap(toFoundLine);

    // ----- Areas, notes and custom types -----

    const toAreaRow = ({ id, name, color }: Area): ObjectRow => {
        const tableIds = tables
            .filter((table) => table.parentAreaId === id)
            .map((table) => table.id);
        return {
            key: getObjectKey({ kind: 'area', id }),
            kind: 'area',
            id,
            name,
            color,
            count: tableIds.length,
            unit: 'tables',
            tableIds,
            // The canvas hides an area together with the last of its tables.
            isHidden:
                tableIds.length > 0 &&
                tableIds.every((tableId) => hiddenTableIds.has(tableId)),
        };
    };

    const toNoteRow = ({ id, content, color }: Note): ObjectRow => ({
        key: getObjectKey({ kind: 'note', id }),
        kind: 'note',
        id,
        name: content.trim().replace(/\s+/g, ' '),
        color,
        tableIds: [],
        isHidden: false,
    });

    const typeSchemas = new Set(customTypes?.map(({ schema }) => schema));

    const toCustomTypeRow = (type: DBCustomType): ObjectRow => {
        const isEnum = type.kind === DBCustomTypeKind.enum;
        return {
            key: getObjectKey({ kind: 'customType', id: type.id }),
            kind: 'customType',
            id: type.id,
            name: type.name,
            detail: (typeSchemas.size > 1 && type.schema) || undefined,
            count: (isEnum ? type.values : type.fields)?.length ?? 0,
            unit: isEnum ? 'values' : 'fields',
            tableIds: [],
            isHidden: false,
        };
    };

    const toFoundRows = <T>(objects: T[], toRow: (object: T) => ObjectRow) =>
        objects.map(toRow).filter(({ name }) => isFound(name));

    return [
        toTableSection(
            'tables',
            tables.filter((table) => !table.isView)
        ),
        toTableSection(
            'views',
            tables.filter((table) => table.isView)
        ),
        toSection('relationships', [toGroup('relationships', lines)]),
        toSection('areas', [
            toGroup('areas', toFoundRows(sortedAreas, toAreaRow)),
        ]),
        toSection('notes', [
            toGroup(
                'notes',
                toFoundRows(
                    sortObjects(notes, sort, ({ content }) => content),
                    toNoteRow
                )
            ),
        ]),
        ...(customTypes
            ? [
                  toSection('customTypes', [
                      toGroup(
                          'customTypes',
                          toFoundRows(
                              sortObjects(
                                  customTypes,
                                  sort,
                                  ({ name }) => name
                              ),
                              toCustomTypeRow
                          )
                      ),
                  ]),
              ]
            : []),
    ];
};
