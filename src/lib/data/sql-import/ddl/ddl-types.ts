export interface DDLName {
    /** Unquoted path, e.g. ['project', 'dataset', 'table'] */
    parts: string[];
    name: string;
    schema?: string;
}

export interface DDLColumn {
    name: string;
    /**
     * Type text as written, without array brackets and column options; ''
     * when omitted
     */
    type: string;
    /** Type text up to its arguments, e.g. `varchar` */
    baseType: string;
    /** Raw text between the parentheses of the type */
    typeArgs?: string;
    /** The type as a name, to look up types the script defines itself */
    typeName?: DDLName;
    isArray: boolean;
    nullable?: boolean;
    primaryKey: boolean;
    unique: boolean;
    increment: boolean;
    default?: string;
    comment?: string;
    collation?: string;
    /** MySQL: the column to place this one after, null for the first place */
    after?: string | null;
    /**
     * View columns only: the tables a plain column reference or a `*` may
     * come from, so its definition can be copied once tables are known
     */
    from?: { sources: DDLName[]; column: string };
    line: number;
}

export interface DDLKey {
    name?: string;
    columns: string[];
}

export interface DDLForeignKey {
    name?: string;
    table: DDLName;
    columns: string[];
    referencedTable: DDLName;
    /** Empty when the statement relies on the referenced primary key */
    referencedColumns: string[];
    onDelete?: string;
    onUpdate?: string;
    line: number;
}

export interface DDLIndex extends DDLKey {
    unique: boolean;
    type?: string;
}

export interface DDLTable {
    name: DDLName;
    isView: boolean;
    isMaterializedView: boolean;
    columns: DDLColumn[];
    primaryKey?: DDLKey;
    uniqueKeys: DDLKey[];
    indexes: DDLIndex[];
    checks: string[];
    comment?: string;
    /** Tables and views read by a view */
    sources: DDLName[];
    /** Clauses that have no equivalent in a diagram, e.g. PARTITION BY */
    droppedClauses: string[];
    line: number;
}

export interface DDLEnumType {
    name: DDLName;
    values: string[];
}

export interface DDLCompositeType {
    name: DDLName;
    fields: { field: string; type: string }[];
}

export interface DDLParseResult {
    tables: DDLTable[];
    /** Tables the script drops or renames, under the name they had */
    removedTables: DDLName[];
    enumTypes: DDLEnumType[];
    compositeTypes: DDLCompositeType[];
    foreignKeys: DDLForeignKey[];
    comments: {
        target: 'table' | 'column';
        path: string[];
        text: string;
    }[];
    warnings: string[];
    /** `fatal`: an unterminated string or comment hides the rest */
    problems: { message: string; line: number; fatal?: boolean }[];
    /** Number of CREATE TABLE statements seen, whether or not they were read */
    tableStatements: number;
    /** CREATE TABLE statements whose columns could not be read */
    unreadTables: number;
}
