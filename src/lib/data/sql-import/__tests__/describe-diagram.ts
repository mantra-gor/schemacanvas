import type { DatabaseType } from '@/lib/domain/database-type';
import type { DBField } from '@/lib/domain/db-field';
import type { Diagram } from '@/lib/domain/diagram';
import { loadFromDatabaseMetadata } from '@/lib/data/import-metadata/import';
import { loadDatabaseMetadata } from '@/lib/data/import-metadata/metadata-types/database-metadata';
import { fixMetadataJson } from '@/lib/data/import-metadata/utils';
import { sqlImportToDiagramWithWarnings } from '../index';

const typeOf = (field: DBField): string => {
    const size =
        field.characterMaximumLength ??
        (field.precision === undefined || field.precision === null
            ? undefined
            : [field.precision, field.scale ?? undefined]
                  .filter((part) => part !== undefined)
                  .join(','));
    return `${field.type.name}${size === undefined ? '' : `(${size})`}${field.isArray ? '[]' : ''}`;
};

/** A diagram as short lines of text, for tests that compare whole diagrams */
export const describeDiagram = (diagram: Diagram): string[] => {
    const tables = diagram.tables ?? [];
    const nameOf = (id: string) => tables.find((t) => t.id === id)?.name;
    const fieldOf = (tableId: string, fieldId: string) =>
        tables
            .find((t) => t.id === tableId)
            ?.fields.find((f) => f.id === fieldId)?.name;

    return [
        ...tables.flatMap((table) => {
            const kind = table.isMaterializedView
                ? 'MATERIALIZED VIEW'
                : table.isView
                  ? 'VIEW'
                  : 'TABLE';
            const path = [table.schema, table.name].filter(Boolean).join('.');
            return [
                `${kind} ${path}${table.comments ? ` -- ${table.comments}` : ''}`,
                ...table.fields.map((field) =>
                    [
                        `  ${field.name} ${typeOf(field)}`,
                        field.nullable ? '' : 'NOT NULL',
                        field.primaryKey ? 'PK' : '',
                        field.unique && !field.primaryKey ? 'UNIQUE' : '',
                        field.increment ? 'INCREMENT' : '',
                        field.default ? `DEFAULT ${field.default}` : '',
                        field.collation ? `COLLATE ${field.collation}` : '',
                        field.comments ? `-- ${field.comments}` : '',
                    ]
                        .filter(Boolean)
                        .join(' ')
                ),
                ...table.indexes.flatMap((index) => {
                    const columns = index.fieldIds.map((id) =>
                        fieldOf(table.id, id)
                    );
                    // Says no more than the PK of the column
                    const isPlainKey =
                        index.isPrimaryKey &&
                        !index.name &&
                        columns.length === 1;
                    if (isPlainKey) return [];
                    const label = index.isPrimaryKey
                        ? 'primary key'
                        : index.unique
                          ? 'unique index'
                          : 'index';
                    return [
                        `  ${label}`,
                        index.name,
                        `(${columns.join(', ')})`,
                        index.type ?? '',
                    ]
                        .filter(Boolean)
                        .join(' ');
                }),
                ...(table.checkConstraints ?? []).map(
                    ({ expression }) => `  check ${expression}`
                ),
            ];
        }),
        ...(diagram.relationships ?? []).map((r) =>
            [
                `FK ${r.name}: ${nameOf(r.targetTableId)}.${fieldOf(r.targetTableId, r.targetFieldId)}`,
                `-> ${nameOf(r.sourceTableId)}.${fieldOf(r.sourceTableId, r.sourceFieldId)}`,
                r.onDelete ? `on delete ${r.onDelete}` : '',
                r.onUpdate ? `on update ${r.onUpdate}` : '',
            ]
                .filter(Boolean)
                .join(' ')
        ),
        ...(diagram.dependencies ?? []).map(
            (d) => `USES ${nameOf(d.dependentTableId)} -> ${nameOf(d.tableId)}`
        ),
        ...(diagram.customTypes ?? []).map(
            (type) =>
                `TYPE ${[type.schema, type.name].filter(Boolean).join('.')} (${(
                    type.values ??
                    (type.fields ?? []).map((f) => `${f.field} ${f.type}`)
                ).join(' | ')})`
        ),
    ];
};

/** Imports a script and describes the result */
export const importScript = async (
    sqlContent: string,
    databaseType: DatabaseType
) => {
    const { diagram, warnings } = await sqlImportToDiagramWithWarnings({
        sqlContent,
        sourceDatabaseType: databaseType,
        targetDatabaseType: databaseType,
    });
    return { diagram, warnings, lines: describeDiagram(diagram) };
};

/** Imports what a metadata query printed, as it is pasted into the app */
export const importQueryResult = async (
    text: string,
    databaseType: DatabaseType
) => {
    const warnings: string[] = [];
    const diagram = await loadFromDatabaseMetadata({
        databaseType,
        databaseMetadata: loadDatabaseMetadata(fixMetadataJson(text)),
        warnings,
    });
    return { diagram, warnings, lines: describeDiagram(diagram) };
};

interface Import {
    diagram: Diagram;
    lines: string[];
    warnings: string[];
}

/** The lines of an import, each with the name of its table in front */
const factsOf = ({ lines, warnings }: Import): string[] => {
    let table = '';
    return [
        ...lines.map((line) => {
            if (line.startsWith('  ')) return `${table}: ${line.trim()}`;
            table = line.replace(
                /^(TABLE|(MATERIALIZED )?VIEW) | -- .*$/gs,
                ''
            );
            return line;
        }),
        ...warnings.map(
            // A query result has no lines to point to
            (warning) =>
                `Warning: ${warning.replace(/^Line \d+: (.)/, (_, first: string) => first.toUpperCase())}`
        ),
    ];
};

const columnsOf = ({ diagram }: Import): Map<string, string[]> =>
    new Map(
        (diagram.tables ?? []).map(({ schema, name, fields }) => [
            [schema, name].filter(Boolean).join('.'),
            fields.map((field) => field.name),
        ])
    );

/** The tables whose common columns stand in another order */
const reorderedTables = (first: Import, second: Import): string[] => {
    const others = columnsOf(second);
    return [...columnsOf(first)].flatMap(([table, names]) => {
        const otherNames = others.get(table) ?? [];
        const common = names.filter((name) => otherNames.includes(name));
        const isSame = otherNames
            .filter((name) => names.includes(name))
            .every((name, index) => name === common[index]);
        return isSame ? [] : [table];
    });
};

/**
 * What two imports of the same schema do not have in common, sorted: `- ` is
 * only in the first one, `+ ` only in the second one. The order of tables,
 * keys and types has no meaning and is not compared.
 */
export const compareImports = (first: Import, second: Import): string[] => {
    const onlyIn = (a: string[], b: string[]) => {
        const rest = [...b];
        return a.filter((fact) => {
            const index = rest.indexOf(fact);
            if (index !== -1) rest.splice(index, 1);
            return index === -1;
        });
    };
    const [a, b] = [factsOf(first), factsOf(second)];
    return [
        ...onlyIn(a, b).map((fact) => `- ${fact}`),
        ...onlyIn(b, a).map((fact) => `+ ${fact}`),
        ...reorderedTables(first, second).map(
            (table) => `! ${table}: the columns are in another order`
        ),
    ].sort();
};
