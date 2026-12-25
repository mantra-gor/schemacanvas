import type { DDLColumn, DDLTable } from './ddl-types';

export const computedColumnWarning = (
    { name: { name } }: DDLTable,
    column: DDLColumn
): string =>
    `Table "${name}": the expression of computed column "${column.name}" is not kept${column.type ? '' : ', and its type is unknown'}`;

export const expressionIndexWarning = (
    { name: { name } }: DDLTable,
    index: string | undefined
): string =>
    `Index "${index ?? ''}" on table "${name}" does not name plain columns and was skipped`;

export const partialIndexWarning = (
    { name: { name } }: DDLTable,
    index: string | undefined,
    isUnique: boolean
): string =>
    `Index "${index ?? ''}" on table "${name}" covers only some rows; its WHERE condition is not kept${isUnique ? ', so the index is not unique in the diagram' : ''}`;

const listNames = (names: string[]): string => {
    const shown = names.slice(0, names.length > 4 ? 3 : 4);
    const rest = names.length - shown.length;
    return `"${shown.join('", "')}"${rest > 0 ? ` and ${rest} more` : ''}`;
};

/** One warning for all the tables that lose the same clauses */
export const droppedClauseWarnings = (tables: DDLTable[]): string[] => {
    const namesByClauses = new Map<string, string[]>();
    tables.forEach(({ name: { name }, droppedClauses }) => {
        if (droppedClauses.length === 0) return;
        const clauses = [...new Set(droppedClauses)].join(', ');
        namesByClauses.set(clauses, [
            ...(namesByClauses.get(clauses) ?? []),
            name,
        ]);
    });
    return [...namesByClauses].map(
        ([clauses, names]) =>
            `${names.length > 1 ? 'Tables' : 'Table'} ${listNames(names)}: ${clauses} ${clauses.includes(', ') ? 'are' : 'is'} not kept in the diagram`
    );
};
