import type { DDLColumn, DDLName, DDLTable } from './ddl-types';
import { sameName } from './names';

/** A domain (PostgreSQL) or alias type (T-SQL) and what it stands for */
export interface TypeAlias {
    name: DDLName;
    definition: DDLColumn;
    hasCheck: boolean;
}

/**
 * A diagram has no domains, so their columns get the type behind them.
 * Returns a warning for each domain that is used.
 */
export const resolveTypeAliases = (
    tables: DDLTable[],
    aliases: TypeAlias[]
): string[] => {
    if (aliases.length === 0) return [];
    const used = new Set<TypeAlias>();

    tables.forEach(({ columns }) =>
        columns.forEach((column) => {
            // A domain can build on another one
            for (let depth = 0; depth < 10; depth++) {
                const alias = aliases.find(
                    ({ name }) =>
                        column.typeName && sameName(name, column.typeName)
                );
                if (!alias) return;
                const { definition } = alias;
                used.add(alias);
                column.type = definition.type;
                column.baseType = definition.baseType;
                column.typeArgs = definition.typeArgs;
                column.typeName = definition.typeName;
                column.isArray ||= definition.isArray;
                column.nullable ??= definition.nullable;
                column.default ??= definition.default;
                column.collation ??= definition.collation;
            }
        })
    );
    return [...used].map(
        ({ name, definition, hasCheck }) =>
            `Type "${name.name}" is not kept; its columns use ${definition.type}${definition.isArray ? '[]' : ''}${hasCheck ? ', without its CHECK constraint' : ''}`
    );
};
