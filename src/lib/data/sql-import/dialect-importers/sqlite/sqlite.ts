import type {
    SQLParserResult,
    SQLTable,
    SQLColumn,
    SQLForeignKey,
} from '../../common';

import {
    getTableIdWithSchemaSupport,
    isValidForeignKeyRelationship,
} from './sqlite-common';

/**
 * SQLite-specific parsing logic
 */
export async function fromSQLite(sqlContent: string): Promise<SQLParserResult> {
    const tables: SQLTable[] = [];
    const relationships: SQLForeignKey[] = [];
    const tableMap: Record<string, string> = {}; // Maps table name to its ID

    try {
        // SPECIAL HANDLING: Direct regex-based parser for SQLite DDL
        // This ensures we handle all SQLite-specific syntax including tables without types
        const directlyParsedTables = parseCreateTableStatements(sqlContent);

        // Always try direct parsing first as it's more reliable for SQLite
        if (directlyParsedTables.length > 0) {
            // Map the direct parsing results to the expected SQLParserResult format
            directlyParsedTables.forEach((table) => {
                const tableId = getTableIdWithSchemaSupport(table.name);
                tableMap[table.name] = tableId;

                // Add the table with its columns
                tables.push({
                    id: tableId,
                    name: table.name,
                    columns: table.columns,
                    indexes: [],
                    order: tables.length,
                });
            });

            // Process foreign keys using the regex approach
            findForeignKeysUsingRegex(sqlContent, tableMap, relationships);

            // Create placeholder tables for any missing referenced tables
            addPlaceholderTablesForFKReferences(
                tables,
                relationships,
                tableMap
            );

            // Filter out any invalid relationships
            const validRelationships = relationships.filter((rel) => {
                return isValidForeignKeyRelationship(rel, tables);
            });

            return { tables, relationships: validRelationships };
        }

        return { tables, relationships };
    } catch (error) {
        console.error('Error parsing SQLite SQL:', error);
        throw error;
    }
}

/**
 * Parse SQLite CREATE TABLE statements directly to preserve exact type information
 */
function parseCreateTableStatements(sqlContent: string): {
    name: string;
    columns: SQLColumn[];
}[] {
    const tables: {
        name: string;
        columns: SQLColumn[];
        primaryKeyColumns?: string[];
    }[] = [];

    // Remove comments before processing
    const cleanedSQL = sqlContent
        .split('\n')
        .map((line) => {
            const commentIndex = line.indexOf('--');
            if (commentIndex >= 0) {
                return line.substring(0, commentIndex);
            }
            return line;
        })
        .join('\n');

    // Match all CREATE TABLE statements including those without column definitions
    const createTableRegex =
        /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["'`]?(\w+)["'`]?\s*\(([^;]+?)\)\s*;/gis;
    let match;

    while ((match = createTableRegex.exec(cleanedSQL)) !== null) {
        const tableName = match[1];
        const tableBody = match[2].trim();

        const table: {
            name: string;
            columns: SQLColumn[];
            primaryKeyColumns?: string[];
        } = {
            name: tableName,
            columns: [],
            primaryKeyColumns: [],
        };

        // Special case: sqlite_sequence or tables with columns but no types
        if (tableName === 'sqlite_sequence' || !tableBody.includes(' ')) {
            // Parse simple column list without types (e.g., "name,seq")
            const simpleColumns = tableBody.split(',').map((col) => col.trim());
            for (const colName of simpleColumns) {
                if (
                    colName &&
                    !colName.toUpperCase().startsWith('FOREIGN KEY') &&
                    !colName.toUpperCase().startsWith('PRIMARY KEY') &&
                    !colName.toUpperCase().startsWith('UNIQUE') &&
                    !colName.toUpperCase().startsWith('CHECK') &&
                    !colName.toUpperCase().startsWith('CONSTRAINT')
                ) {
                    table.columns.push({
                        name: colName.replace(/["'`]/g, ''),
                        type: 'TEXT', // Default to TEXT for untyped columns
                        nullable: true,
                        primaryKey: false,
                        unique: false,
                        default: '',
                        increment: false,
                    });
                }
            }
        } else {
            // Parse normal table with typed columns
            // Split by commas not inside parentheses
            const columnDefs = [];
            let current = '';
            let parenDepth = 0;

            for (let i = 0; i < tableBody.length; i++) {
                const char = tableBody[i];
                if (char === '(') parenDepth++;
                else if (char === ')') parenDepth--;
                else if (char === ',' && parenDepth === 0) {
                    columnDefs.push(current.trim());
                    current = '';
                    continue;
                }
                current += char;
            }
            if (current.trim()) {
                columnDefs.push(current.trim());
            }

            for (const columnDef of columnDefs) {
                const line = columnDef.trim();
                const upperLine = line.toUpperCase();

                // Handle table-level PRIMARY KEY constraint
                // Matches: PRIMARY KEY (col1, col2) or CONSTRAINT name PRIMARY KEY (col1, col2)
                if (
                    upperLine.startsWith('PRIMARY KEY') ||
                    (upperLine.startsWith('CONSTRAINT') &&
                        upperLine.includes('PRIMARY KEY'))
                ) {
                    const pkMatch = line.match(/PRIMARY\s+KEY\s*\(([^)]+)\)/i);
                    if (pkMatch) {
                        const pkCols = pkMatch[1]
                            .split(',')
                            .map((c) => c.trim().replace(/["'`]/g, ''));
                        table.primaryKeyColumns = pkCols;
                    }
                    continue;
                }

                // Skip other constraints
                if (
                    upperLine.startsWith('FOREIGN KEY') ||
                    upperLine.startsWith('UNIQUE') ||
                    upperLine.startsWith('CHECK') ||
                    upperLine.startsWith('CONSTRAINT')
                ) {
                    continue;
                }

                // Parse column: handle both quoted and unquoted identifiers
                // Pattern: [quotes]columnName[quotes] dataType [constraints]
                const columnPattern = /^["'`]?([\w]+)["'`]?\s+(\w+)(.*)$/i;
                const columnMatch = columnPattern.exec(line);

                if (columnMatch) {
                    const columnName = columnMatch[1];
                    const rawType = columnMatch[2].toUpperCase();
                    const restOfLine = columnMatch[3] || '';
                    const upperRest = restOfLine.toUpperCase();

                    // Determine column properties
                    const isPrimaryKey = upperRest.includes('PRIMARY KEY');
                    const isAutoIncrement = upperRest.includes('AUTOINCREMENT');
                    const isNotNull =
                        upperRest.includes('NOT NULL') || isPrimaryKey;
                    const isUnique =
                        upperRest.includes('UNIQUE') || isPrimaryKey;

                    // Extract default value
                    let defaultValue = '';
                    const defaultMatch = /DEFAULT\s+([^,)]+)/i.exec(restOfLine);
                    if (defaultMatch) {
                        defaultValue = defaultMatch[1].trim();
                        // Remove quotes if present
                        if (
                            (defaultValue.startsWith("'") &&
                                defaultValue.endsWith("'")) ||
                            (defaultValue.startsWith('"') &&
                                defaultValue.endsWith('"'))
                        ) {
                            defaultValue = defaultValue.slice(1, -1);
                        }
                    }

                    // Map to appropriate SQLite storage class
                    let columnType = rawType;
                    if (rawType === 'INTEGER' || rawType === 'INT') {
                        columnType = 'INTEGER';
                    } else if (
                        [
                            'REAL',
                            'FLOAT',
                            'DOUBLE',
                            'NUMERIC',
                            'DECIMAL',
                        ].includes(rawType)
                    ) {
                        columnType = 'REAL';
                    } else if (rawType === 'BLOB' || rawType === 'BINARY') {
                        columnType = 'BLOB';
                    } else if (
                        ['TIMESTAMP', 'DATETIME', 'DATE', 'TIME'].includes(
                            rawType
                        )
                    ) {
                        columnType = 'TIMESTAMP';
                    } else if (
                        ['TEXT', 'VARCHAR', 'CHAR', 'CLOB', 'STRING'].includes(
                            rawType
                        ) ||
                        rawType.startsWith('VARCHAR') ||
                        rawType.startsWith('CHAR')
                    ) {
                        columnType = 'TEXT';
                    } else {
                        // Default to TEXT for unknown types
                        columnType = 'TEXT';
                    }

                    // Add column to the table
                    table.columns.push({
                        name: columnName,
                        type: columnType,
                        nullable: !isNotNull,
                        primaryKey: isPrimaryKey,
                        unique: isUnique,
                        default: defaultValue,
                        increment:
                            isPrimaryKey &&
                            isAutoIncrement &&
                            columnType === 'INTEGER',
                    });
                }
            }
        }

        // Apply table-level PRIMARY KEY constraint to columns
        if (table.primaryKeyColumns && table.primaryKeyColumns.length > 0) {
            const isSingleColumnPK = table.primaryKeyColumns.length === 1;
            for (const col of table.columns) {
                if (table.primaryKeyColumns.includes(col.name)) {
                    col.primaryKey = true;
                    // Only mark as unique if single-column PK
                    if (isSingleColumnPK) {
                        col.unique = true;
                    }
                    // In SQLite, INTEGER PRIMARY KEY is auto-incrementing
                    if (col.type.toLowerCase() === 'integer') {
                        col.increment = true;
                    }
                }
            }
        }

        if (table.columns.length > 0 || tableName === 'sqlite_sequence') {
            tables.push(table);
        }
    }

    return tables;
}

/**
 * Uses regular expressions to find foreign key relationships in the SQL content
 */
function findForeignKeysUsingRegex(
    sqlContent: string,
    tableMap: Record<string, string>,
    relationships: SQLForeignKey[]
): void {
    // Define patterns to find foreign keys
    const foreignKeyPatterns = [
        // Pattern for inline column references - REFERENCES table_name(column_name)
        /\b(\w+)\b\s+\w+(?:\([^)]*\))?\s+(?:NOT\s+NULL\s+)?(?:REFERENCES)\s+["'`]?(\w+)["'`]?\s*\(\s*["'`]?(\w+)["'`]?\s*\)/gi,

        // Pattern: FOREIGN KEY (column_name) REFERENCES table_name(column_name)
        /FOREIGN\s+KEY\s*\(\s*["'`]?(\w+)["'`]?\s*\)\s+REFERENCES\s+["'`]?(\w+)["'`]?\s*\(\s*["'`]?(\w+)["'`]?\s*\)/gi,

        // Pattern for quoted column names with optional ON DELETE/UPDATE clauses
        /["'`](\w+)["'`]\s+\w+(?:\([^)]*\))?\s+(?:NOT\s+NULL\s+)?REFERENCES\s+["'`]?(\w+)["'`]?\s*\(\s*["'`]?(\w+)["'`]?\s*\)(?:\s+ON\s+(?:DELETE|UPDATE)\s+[^,)]+)?/gi,
    ];

    // First pass: identify all tables
    const tableNamePattern =
        /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["'`]?(\w+)["'`]?/gi;
    let match;

    tableNamePattern.lastIndex = 0;
    while ((match = tableNamePattern.exec(sqlContent)) !== null) {
        const tableName = match[1];

        // Skip invalid table names
        if (!tableName || tableName === 'CREATE') continue;

        // Ensure the table is in our tableMap
        if (!tableMap[tableName]) {
            const tableId = getTableIdWithSchemaSupport(tableName);
            tableMap[tableName] = tableId;
        }
    }

    // Track already added relationships to avoid duplicates
    const addedRelationships = new Set<string>();

    // Second pass: find foreign keys using regex
    for (const pattern of foreignKeyPatterns) {
        pattern.lastIndex = 0;
        while ((match = pattern.exec(sqlContent)) !== null) {
            const sourceColumn = match[1];
            const targetTable = match[2];
            const targetColumn = match[3];

            // Skip if any required component is missing
            if (!sourceColumn || !targetTable || !targetColumn) continue;

            // Skip invalid column names that might be SQL keywords
            if (
                sourceColumn.toUpperCase() === 'CREATE' ||
                sourceColumn.toUpperCase() === 'FOREIGN' ||
                sourceColumn.toUpperCase() === 'KEY'
            )
                continue;

            // Find the source table by examining the CREATE TABLE statement
            const tableSection = sqlContent.substring(0, match.index);
            const lastCreateTablePos = tableSection.lastIndexOf('CREATE TABLE');

            if (lastCreateTablePos === -1) continue; // Skip if not in a CREATE TABLE

            const tableSubstring = tableSection.substring(lastCreateTablePos);
            const tableMatch =
                /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["'`]?(\w+)["'`]?/i.exec(
                    tableSubstring
                );

            if (!tableMatch || !tableMatch[1]) continue; // Skip if we can't determine the table

            const sourceTable = tableMatch[1];

            // Create a unique key to track this relationship
            const relationshipKey = `${sourceTable}.${sourceColumn}-${targetTable}.${targetColumn}`;

            // Skip if we've already added this relationship
            if (addedRelationships.has(relationshipKey)) continue;
            addedRelationships.add(relationshipKey);

            // Get table IDs
            const sourceTableId =
                tableMap[sourceTable] ||
                getTableIdWithSchemaSupport(sourceTable);
            const targetTableId =
                tableMap[targetTable] ||
                getTableIdWithSchemaSupport(targetTable);

            // Add the relationship
            relationships.push({
                name: `FK_${sourceTable}_${sourceColumn}_${targetTable}`,
                sourceTable,
                sourceSchema: '',
                sourceColumn,
                targetTable,
                targetSchema: '',
                targetColumn,
                sourceTableId,
                targetTableId,
            });
        }
    }

    // Look for additional foreign keys using a more specific pattern for multi-line declarations
    const multiLineFkPattern =
        /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["'`]?(\w+)["'`]?[^;]+?FOREIGN\s+KEY\s*\(\s*["'`]?(\w+)["'`]?\s*\)\s+REFERENCES\s+["'`]?(\w+)["'`]?\s*\(\s*["'`]?(\w+)["'`]?\s*\)/gi;

    multiLineFkPattern.lastIndex = 0;
    while ((match = multiLineFkPattern.exec(sqlContent)) !== null) {
        const sourceTable = match[1];
        const sourceColumn = match[2];
        const targetTable = match[3];
        const targetColumn = match[4];

        // Skip if any part is invalid
        if (!sourceTable || !sourceColumn || !targetTable || !targetColumn)
            continue;

        // Create a unique key to track this relationship
        const relationshipKey = `${sourceTable}.${sourceColumn}-${targetTable}.${targetColumn}`;

        // Skip if we've already added this relationship
        if (addedRelationships.has(relationshipKey)) continue;
        addedRelationships.add(relationshipKey);

        // Get table IDs
        const sourceTableId =
            tableMap[sourceTable] || getTableIdWithSchemaSupport(sourceTable);
        const targetTableId =
            tableMap[targetTable] || getTableIdWithSchemaSupport(targetTable);

        // Add the relationship
        relationships.push({
            name: `FK_${sourceTable}_${sourceColumn}_${targetTable}`,
            sourceTable,
            sourceSchema: '',
            sourceColumn,
            targetTable,
            targetSchema: '',
            targetColumn,
            sourceTableId,
            targetTableId,
        });
    }

    // Filter out relationships to non-existent tables
    const validRelationships = relationships.filter((rel) => {
        // Ensure source table exists
        if (!tableMap[rel.sourceTable]) {
            return false;
        }

        // Don't filter out if the column name is suspicious
        if (
            rel.sourceColumn.toUpperCase() === 'CREATE' ||
            rel.sourceColumn.toUpperCase() === 'FOREIGN' ||
            rel.sourceColumn.toUpperCase() === 'KEY'
        ) {
            return false;
        }

        return true;
    });

    // Replace the relationships array with the filtered list
    relationships.length = 0;
    validRelationships.forEach((rel) => relationships.push(rel));
}

/**
 * Adds placeholder tables for tables referenced in foreign keys that don't exist in the schema
 */
function addPlaceholderTablesForFKReferences(
    tables: SQLTable[],
    relationships: SQLForeignKey[],
    tableMap: Record<string, string>
): void {
    // Get all existing table names
    const existingTableNames = new Set(tables.map((t) => t.name));

    // Find all target tables mentioned in relationships that don't exist
    const missingTableNames = new Set<string>();

    relationships.forEach((rel) => {
        if (rel.targetTable && !existingTableNames.has(rel.targetTable)) {
            missingTableNames.add(rel.targetTable);
        }
    });

    // Add placeholder tables for missing tables
    missingTableNames.forEach((tableName) => {
        // Generate a table ID
        const tableId = getTableIdWithSchemaSupport(tableName);

        // Add to table map
        tableMap[tableName] = tableId;

        // Create minimal placeholder table with the target column as PK
        const targetColumns = new Set<string>();

        // Collect all referenced columns for this table
        relationships.forEach((rel) => {
            if (rel.targetTable === tableName) {
                targetColumns.add(rel.targetColumn);
            }
        });

        // Create columns for the placeholder table
        const columns: SQLColumn[] = Array.from(targetColumns).map(
            (colName) => ({
                name: colName,
                type: 'unknown',
                primaryKey: true, // Assume it's a primary key since it's referenced
                unique: true,
                nullable: false,
            })
        );

        // Add a generic ID column if no columns were found
        if (columns.length === 0) {
            columns.push({
                name: 'id',
                type: 'unknown',
                primaryKey: true,
                unique: true,
                nullable: false,
            });
        }

        // Add the placeholder table
        tables.push({
            id: getTableIdWithSchemaSupport(tableName),
            name: tableName,
            columns,
            indexes: [],
            order: tables.length,
            // This is a placeholder table for a missing referenced table
        });
    });
}
