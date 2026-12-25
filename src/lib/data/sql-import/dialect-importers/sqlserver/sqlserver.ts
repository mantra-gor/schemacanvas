import { generateId } from '@/lib/utils';
import type {
    SQLParserResult,
    SQLTable,
    SQLColumn,
    SQLIndex,
    SQLForeignKey,
    SQLCheckConstraint,
} from '../../common';

/**
 * Extract columns from a CREATE VIEW statement
 * Views can have explicit column names or derive them from the SELECT
 */
function extractColumnsFromView(sql: string): SQLColumn[] {
    const columns: SQLColumn[] = [];

    // First, try to extract explicit column list from CREATE VIEW viewname (col1, col2, ...) AS
    const explicitColumnsMatch = sql.match(
        /CREATE\s+(?:OR\s+ALTER\s+)?VIEW\s+(?:\[?[^\]]+\]?\.)?(?:\[?[^\]]+\]?)\s*\(([^)]+)\)\s*(?:WITH\s+[^)]+\s*)?AS/i
    );

    if (explicitColumnsMatch) {
        // Parse explicit column list
        const columnList = explicitColumnsMatch[1];
        const columnNames = columnList
            .split(',')
            .map((col) => col.trim().replace(/^\[|\]$/g, ''));

        for (const colName of columnNames) {
            if (colName) {
                columns.push({
                    name: colName,
                    type: 'nvarchar', // Default type for views
                    nullable: true,
                    primaryKey: false,
                    unique: false,
                });
            }
        }

        return columns;
    }

    // If no explicit columns, try to extract from SELECT clause
    const selectMatch = sql.match(/\bAS\s+SELECT\s+([\s\S]+?)\s+FROM\s+/i);

    if (selectMatch) {
        const selectClause = selectMatch[1];

        // Handle SELECT * - we can't determine columns
        if (selectClause.trim() === '*') {
            return columns;
        }

        // Split by comma, but be careful of nested functions/expressions
        let depth = 0;
        let currentCol = '';
        const selectParts: string[] = [];

        for (const char of selectClause) {
            if (char === '(' || char === '[') depth++;
            else if (char === ')' || char === ']') depth--;
            else if (char === ',' && depth === 0) {
                selectParts.push(currentCol.trim());
                currentCol = '';
                continue;
            }
            currentCol += char;
        }
        if (currentCol.trim()) {
            selectParts.push(currentCol.trim());
        }

        for (const part of selectParts) {
            let columnName = '';

            // Check for alias: ... AS [name] or ... AS name
            const aliasMatch = part.match(/\s+AS\s+\[?(\w+)\]?\s*$/i);
            if (aliasMatch) {
                columnName = aliasMatch[1];
            } else {
                // Try to extract the column reference
                const colRefMatch = part.match(
                    /(?:[\w[\]]+\.)?\[?(\w+)\]?\s*$/
                );
                if (colRefMatch) {
                    columnName = colRefMatch[1];
                }
            }

            if (columnName && columnName !== '*') {
                columns.push({
                    name: columnName,
                    type: 'nvarchar',
                    nullable: true,
                    primaryKey: false,
                    unique: false,
                });
            }
        }
    }

    return columns;
}

/**
 * Extract CHECK constraints from CREATE TABLE statements
 */
function extractCheckConstraintsFromCreateTable(
    sql: string
): SQLCheckConstraint[] {
    const constraints: SQLCheckConstraint[] = [];

    // Extract the table body
    const tableBodyMatch = sql.match(/\(([\s\S]+)\)/);
    if (!tableBodyMatch) return constraints;

    const tableBody = tableBodyMatch[1];

    // Pattern for CHECK constraints:
    // CHECK (expression) or CONSTRAINT [name] CHECK (expression)
    const checkPattern =
        /(?:CONSTRAINT\s+(?:\[[^\]]+\]|[^\s]+)\s+)?CHECK\s*\(/gi;
    let match;

    while ((match = checkPattern.exec(tableBody)) !== null) {
        const startIdx = match.index + match[0].length;
        let depth = 1;
        let endIdx = startIdx;

        // Find the matching closing parenthesis
        for (let i = startIdx; i < tableBody.length && depth > 0; i++) {
            if (tableBody[i] === '(') depth++;
            else if (tableBody[i] === ')') depth--;
            endIdx = i;
        }

        if (depth === 0) {
            const expression = tableBody.substring(startIdx, endIdx).trim();
            if (expression) {
                constraints.push({ expression });
            }
        }
    }

    return constraints;
}

/**
 * Manual parsing of ALTER TABLE ADD CONSTRAINT statements
 */
function parseAlterTableAddConstraint(statements: string[]): SQLForeignKey[] {
    const fkData: SQLForeignKey[] = [];

    // Regular expressions to extract information from ALTER TABLE statements
    // Handle multi-line ALTER TABLE statements
    const alterTableRegex =
        /ALTER\s+TABLE\s+\[?([^\]]*)\]?\.?\[?([^\]]*)\]?\s+(?:WITH\s+CHECK\s+)?ADD\s+CONSTRAINT\s+\[?([^\]]*)\]?\s+FOREIGN\s+KEY\s*\(\[?([^\]]*)\]?\)\s*REFERENCES\s+\[?([^\]]*)\]?\.?\[?([^\]]*)\]?\s*\(\[?([^\]]*)\]?\)/is;

    for (const stmt of statements) {
        const match = stmt.match(alterTableRegex);
        if (match) {
            const [
                ,
                sourceSchemaOrTable,
                sourceTableIfSchema,
                constraintName,
                sourceColumn,
                targetSchemaOrTable,
                targetTableIfSchema,
                targetColumn,
            ] = match;

            // Handle both schema.table and just table formats
            let sourceSchema = 'dbo';
            let sourceTable = '';
            let targetSchema = 'dbo';
            let targetTable = '';

            // If second group is empty, first group is the table name
            if (!sourceTableIfSchema) {
                sourceTable = sourceSchemaOrTable;
            } else {
                sourceSchema = sourceSchemaOrTable;
                sourceTable = sourceTableIfSchema;
            }

            if (!targetTableIfSchema) {
                targetTable = targetSchemaOrTable;
            } else {
                targetSchema = targetSchemaOrTable;
                targetTable = targetTableIfSchema;
            }

            fkData.push({
                name: constraintName,
                sourceTable: sourceTable,
                sourceSchema: sourceSchema,
                sourceColumn: sourceColumn,
                targetTable: targetTable,
                targetSchema: targetSchema,
                targetColumn: targetColumn,
                sourceTableId: '', // Will be filled by linkRelationships
                targetTableId: '', // Will be filled by linkRelationships
            });
        }
    }

    return fkData;
}

/**
 * Map SQL Server data type strings to normalized types
 * This ensures consistent type handling across the application
 */
function normalizeSQLServerDataType(dataType: string): string {
    // Convert to lowercase for consistent comparison
    const lowerType = dataType.toLowerCase().trim();

    // Handle SQL Server specific types
    switch (lowerType) {
        // Exact numeric types
        case 'tinyint':
            return 'tinyint';
        case 'smallint':
            return 'smallint';
        case 'int':
            return 'int';
        case 'bigint':
            return 'bigint';
        case 'decimal':
        case 'numeric':
            return lowerType;
        case 'money':
        case 'smallmoney':
            return lowerType;

        // Approximate numeric types
        case 'float':
        case 'real':
            return lowerType;

        // Date and time types
        case 'date':
            return 'date';
        case 'datetime':
            return 'datetime';
        case 'datetime2':
            return 'datetime2';
        case 'datetimeoffset':
            return 'datetimeoffset';
        case 'smalldatetime':
            return 'smalldatetime';
        case 'time':
            return 'time';

        // Character strings
        case 'char':
        case 'varchar':
        case 'text':
            return lowerType;

        // Unicode character strings
        case 'nchar':
        case 'nvarchar':
        case 'ntext':
            return lowerType;

        // Binary strings
        case 'binary':
        case 'varbinary':
        case 'image':
            return lowerType;

        // Other data types
        case 'bit':
            return 'bit';
        case 'uniqueidentifier':
            return 'uniqueidentifier';
        case 'xml':
            return 'xml';
        case 'json':
            return 'json';

        // Default fallback
        default:
            return dataType;
    }
}

/**
 * Manual parsing of CREATE TABLE statements
 */
function parseCreateTableManually(
    statement: string,
    tables: SQLTable[],
    tableMap: Record<string, string>,
    relationships: SQLForeignKey[]
): void {
    // Extract table name and schema (handling square brackets)
    const tableMatch = statement.match(
        /CREATE\s+TABLE\s+(?:\[?(\w+)\]?\.)??\[?(\w+)\]?\s*\(/i
    );
    if (!tableMatch) return;

    const [, schema = 'dbo', tableName] = tableMatch;

    // Generate table ID
    const tableId = generateId();
    const tableKey = `${schema}.${tableName}`;
    tableMap[tableKey] = tableId;

    // Extract column definitions
    const columns: SQLColumn[] = [];
    const indexes: SQLIndex[] = [];

    // Find the content between the parentheses
    const tableContentMatch = statement.match(
        /CREATE\s+TABLE\s+[^(]+\(([\s\S]*)\)\s*(?:ON\s+|$)/i
    );
    if (!tableContentMatch) return;

    const tableContent = tableContentMatch[1];

    // Split table content by commas but not within parentheses
    const parts = [];
    let current = '';
    let parenDepth = 0;

    for (let i = 0; i < tableContent.length; i++) {
        const char = tableContent[i];
        if (char === '(') parenDepth++;
        else if (char === ')') parenDepth--;
        else if (char === ',' && parenDepth === 0) {
            parts.push(current.trim());
            current = '';
            continue;
        }
        current += char;
    }
    if (current.trim()) parts.push(current.trim());

    // Process each part (column or constraint)
    for (const part of parts) {
        // Handle standalone FOREIGN KEY definitions (without CONSTRAINT keyword)
        // Format: FOREIGN KEY (column) REFERENCES Table(column)
        if (part.match(/^\s*FOREIGN\s+KEY/i)) {
            const fkMatch = part.match(
                /FOREIGN\s+KEY\s*\(([^)]+)\)\s+REFERENCES\s+(?:\[?(\w+)\]?\.)??\[?(\w+)\]?\s*\(([^)]+)\)/i
            );
            if (fkMatch) {
                const [
                    ,
                    sourceCol,
                    targetSchema = 'dbo',
                    targetTable,
                    targetCol,
                ] = fkMatch;
                relationships.push({
                    name: `FK_${tableName}_${sourceCol.trim().replace(/\[|\]/g, '')}`,
                    sourceTable: tableName,
                    sourceSchema: schema,
                    sourceColumn: sourceCol.trim().replace(/\[|\]/g, ''),
                    targetTable: targetTable || targetSchema,
                    targetSchema: targetTable ? targetSchema : 'dbo',
                    targetColumn: targetCol.trim().replace(/\[|\]/g, ''),
                    sourceTableId: tableId,
                    targetTableId: '', // Will be filled later
                });
            }
            continue;
        }

        // Handle standalone PRIMARY KEY definitions (without CONSTRAINT keyword)
        // Format: PRIMARY KEY (column1, column2, ...)
        if (part.match(/^\s*PRIMARY\s+KEY/i)) {
            const pkColumnsMatch = part.match(
                /PRIMARY\s+KEY(?:\s+CLUSTERED)?\s*\(([\s\S]+?)\)/i
            );
            if (pkColumnsMatch) {
                const pkColumns = pkColumnsMatch[1].split(',').map((c) =>
                    c
                        .trim()
                        .replace(/\[|\]|\s+(ASC|DESC)/gi, '')
                        .trim()
                );
                const isSingleColumnPK = pkColumns.length === 1;
                pkColumns.forEach((col) => {
                    const column = columns.find((c) => c.name === col);
                    if (column) {
                        column.primaryKey = true;
                        // Only mark as unique if single-column PK
                        if (isSingleColumnPK) {
                            column.unique = true;
                        }
                    }
                });
            }
            continue;
        }

        // Handle constraint definitions
        if (part.match(/^\s*CONSTRAINT/i)) {
            // Parse constraints
            const constraintMatch = part.match(
                /CONSTRAINT\s+\[?(\w+)\]?\s+(PRIMARY\s+KEY|UNIQUE|FOREIGN\s+KEY)/i
            );
            if (constraintMatch) {
                const [, constraintName, constraintType] = constraintMatch;

                if (constraintType.match(/PRIMARY\s+KEY/i)) {
                    // Extract columns from PRIMARY KEY constraint - handle multi-line format
                    const pkColumnsMatch = part.match(
                        /PRIMARY\s+KEY(?:\s+CLUSTERED)?\s*\(([\s\S]+?)\)/i
                    );
                    if (pkColumnsMatch) {
                        const pkColumns = pkColumnsMatch[1]
                            .split(',')
                            .map((c) =>
                                c
                                    .trim()
                                    .replace(/\[|\]|\s+(ASC|DESC)/gi, '')
                                    .trim()
                            );
                        const isSingleColumnPK = pkColumns.length === 1;
                        pkColumns.forEach((col) => {
                            const column = columns.find((c) => c.name === col);
                            if (column) {
                                column.primaryKey = true;
                                // Only mark as unique if single-column PK
                                if (isSingleColumnPK) {
                                    column.unique = true;
                                }
                            }
                        });
                    }
                } else if (constraintType === 'UNIQUE') {
                    // Extract columns from UNIQUE constraint
                    const uniqueColumnsMatch = part.match(
                        /UNIQUE(?:\s+NONCLUSTERED)?\s*\(([\s\S]+?)\)/i
                    );
                    if (uniqueColumnsMatch) {
                        const uniqueColumns = uniqueColumnsMatch[1]
                            .split(',')
                            .map((c) =>
                                c
                                    .trim()
                                    .replace(/\[|\]|\s+(ASC|DESC)/gi, '')
                                    .trim()
                            );
                        indexes.push({
                            name: constraintName,
                            columns: uniqueColumns,
                            unique: true,
                        });
                    }
                } else if (constraintType.match(/FOREIGN\s+KEY/i)) {
                    // Parse foreign key constraint
                    const fkMatch = part.match(
                        /FOREIGN\s+KEY\s*\(([^)]+)\)\s+REFERENCES\s+(?:\[?(\w+)\]?\.)??\[?(\w+)\]?\s*\(([^)]+)\)/i
                    );
                    if (fkMatch) {
                        const [
                            ,
                            sourceCol,
                            targetSchema = 'dbo',
                            targetTable,
                            targetCol,
                        ] = fkMatch;
                        relationships.push({
                            name: constraintName,
                            sourceTable: tableName,
                            sourceSchema: schema,
                            sourceColumn: sourceCol
                                .trim()
                                .replace(/\[|\]/g, ''),
                            targetTable: targetTable,
                            targetSchema: targetSchema,
                            targetColumn: targetCol
                                .trim()
                                .replace(/\[|\]/g, ''),
                            sourceTableId: tableId,
                            targetTableId: '', // Will be filled later
                        });
                    }
                }
            }
            continue;
        }

        // Parse column definition - handle both numeric args and 'max'
        // Handle brackets around column names and types
        let columnMatch = part.match(
            /^\s*\[?(\w+)\]?\s+\[?(\w+)\]?(?:\s*\(\s*([\d,\s]+|max)\s*\))?(.*)$/i
        );

        // If no match, try pattern for preprocessed types without parentheses
        if (!columnMatch) {
            columnMatch = part.match(/^\s*(\w+)\s+(\w+)\s+([\d,\s]+)\s+(.*)$/i);
        }

        // Handle unusual format: [COLUMN_NAME] (VARCHAR)(32)
        if (!columnMatch) {
            columnMatch = part.match(
                /^\s*\[?(\w+)\]?\s+\((\w+)\)\s*\(([\d,\s]+|max)\)(.*)$/i
            );
        }

        if (columnMatch) {
            const [, colName, baseType, typeArgs, rest] = columnMatch;

            if (
                colName &&
                !colName.match(/^(PRIMARY|FOREIGN|UNIQUE|CHECK)$/i)
            ) {
                // Check for inline foreign key
                const inlineFkMatch = rest.match(
                    /FOREIGN\s+KEY\s+REFERENCES\s+(?:\[?(\w+)\]?\.)??\[?(\w+)\]?\s*\(([^)]+)\)/i
                );

                // Also check if there's a FOREIGN KEY after a comma with column name
                // Format: , FOREIGN KEY (columnname) REFERENCES Table(column)
                if (!inlineFkMatch && rest.includes('FOREIGN KEY')) {
                    const fkWithColumnMatch = rest.match(
                        /,\s*FOREIGN\s+KEY\s*\((\w+)\)\s+REFERENCES\s+(?:\[?(\w+)\]?\.)??\[?(\w+)\]?\s*\(([^)]+)\)/i
                    );
                    if (fkWithColumnMatch) {
                        const [, srcCol, targetSchema, targetTable, targetCol] =
                            fkWithColumnMatch;
                        // Only process if srcCol matches current colName (case-insensitive)
                        if (srcCol.toLowerCase() === colName.toLowerCase()) {
                            // Create FK relationship
                            relationships.push({
                                name: `FK_${tableName}_${colName}`,
                                sourceTable: tableName,
                                sourceSchema: schema,
                                sourceColumn: colName,
                                targetTable: targetTable || targetSchema,
                                targetSchema: targetTable
                                    ? targetSchema || 'dbo'
                                    : 'dbo',
                                targetColumn: targetCol
                                    .trim()
                                    .replace(/\[|\]/g, ''),
                                sourceTableId: tableId,
                                targetTableId: '', // Will be filled later
                            });
                        }
                    }
                } else if (inlineFkMatch) {
                    const [, targetSchema = 'dbo', targetTable, targetCol] =
                        inlineFkMatch;
                    relationships.push({
                        name: `FK_${tableName}_${colName}`,
                        sourceTable: tableName,
                        sourceSchema: schema,
                        sourceColumn: colName,
                        targetTable: targetTable,
                        targetSchema: targetSchema,
                        targetColumn: targetCol.trim().replace(/\[|\]/g, ''),
                        sourceTableId: tableId,
                        targetTableId: '', // Will be filled later
                    });
                }

                const isPrimaryKey = !!rest.match(/PRIMARY\s+KEY/i);
                const isNotNull = !!rest.match(/NOT\s+NULL/i);
                const isIdentity = !!rest.match(
                    /IDENTITY(?:\s*\(\s*\d+\s*,\s*\d+\s*\))?/i
                );
                const isUnique = !!rest.match(/UNIQUE/i);
                const defaultMatch = rest.match(/DEFAULT\s+([^,]+)/i);

                // Parse type arguments
                let parsedTypeArgs: number[] | string | undefined;
                if (typeArgs) {
                    if (typeArgs.toLowerCase() === 'max') {
                        // Preserve 'max' keyword for varchar/nvarchar types
                        parsedTypeArgs = 'max';
                    } else {
                        // Parse numeric args
                        parsedTypeArgs = typeArgs
                            .split(',')
                            .map((arg) => parseInt(arg.trim()));
                    }
                }

                const column: SQLColumn = {
                    name: colName,
                    type: normalizeSQLServerDataType(baseType.trim()),
                    nullable: !isNotNull && !isPrimaryKey,
                    primaryKey: isPrimaryKey,
                    unique: isUnique,
                    increment: isIdentity,
                    default: defaultMatch ? defaultMatch[1].trim() : undefined,
                };

                // Add type arguments if present
                if (parsedTypeArgs) {
                    if (typeof parsedTypeArgs === 'string') {
                        // For 'max' keyword
                        column.typeArgs = parsedTypeArgs;
                    } else if (parsedTypeArgs.length > 0) {
                        // For numeric arguments
                        column.typeArgs = parsedTypeArgs;
                    }
                }

                columns.push(column);
            }
        }
    }

    // Extract check constraints
    const checkConstraints = extractCheckConstraintsFromCreateTable(statement);

    // Add the table
    tables.push({
        id: tableId,
        name: tableName,
        schema: schema,
        columns,
        indexes,
        checkConstraints:
            checkConstraints.length > 0 ? checkConstraints : undefined,
        order: tables.length,
    });
}

/**
 * Parse SQL Server DDL scripts and extract database structure
 * @param sqlContent SQL Server DDL content as string
 * @returns Parsed structure including tables, columns, and relationships
 */
export async function fromSQLServer(
    sqlContent: string
): Promise<SQLParserResult> {
    const tables: SQLTable[] = [];
    const relationships: SQLForeignKey[] = [];
    const tableMap: Record<string, string> = {}; // Maps table name to its ID

    try {
        // First, handle ALTER TABLE statements for foreign keys
        // Split by GO or semicolon for SQL Server
        let statements = sqlContent
            .split(/(?:GO\s*$|;\s*$)/im)
            .filter((stmt) => stmt.trim().length > 0);

        // Additional splitting for CREATE TABLE statements that might not be separated by semicolons
        // If we have a statement with multiple CREATE TABLE, split them
        const expandedStatements: string[] = [];
        for (const stmt of statements) {
            // Check if this statement contains multiple CREATE TABLE statements
            if ((stmt.match(/CREATE\s+TABLE/gi) || []).length > 1) {
                // Split by ") ON [PRIMARY]" followed by CREATE TABLE
                const parts = stmt.split(
                    /\)\s*ON\s*\[PRIMARY\]\s*(?=CREATE\s+TABLE)/gi
                );
                for (let i = 0; i < parts.length; i++) {
                    let part = parts[i].trim();
                    // Re-add ") ON [PRIMARY]" to all parts except the last (which should already have it)
                    if (i < parts.length - 1 && part.length > 0) {
                        part += ') ON [PRIMARY]';
                    }
                    if (part.trim().length > 0) {
                        expandedStatements.push(part);
                    }
                }
            } else {
                expandedStatements.push(stmt);
            }
        }
        statements = expandedStatements;

        const alterTableStatements = statements.filter(
            (stmt) =>
                stmt.trim().toUpperCase().includes('ALTER TABLE') &&
                stmt.includes('FOREIGN KEY')
        );

        if (alterTableStatements.length > 0) {
            const fkData = parseAlterTableAddConstraint(alterTableStatements);
            // Store foreign key relationships for later processing
            relationships.push(...fkData);
        }

        // Parse CREATE TABLE statements manually first
        const createTableStatements = statements.filter((stmt) =>
            stmt.trim().toUpperCase().includes('CREATE TABLE')
        );

        for (const stmt of createTableStatements) {
            parseCreateTableManually(stmt, tables, tableMap, relationships);
        }

        // Parse CREATE VIEW statements
        const createViewStatements = statements.filter((stmt) => {
            const upperStmt = stmt.trim().toUpperCase();
            return (
                upperStmt.includes('CREATE VIEW') ||
                upperStmt.includes('CREATE OR ALTER VIEW')
            );
        });

        for (const stmt of createViewStatements) {
            // Extract view name and schema
            // Handle: CREATE VIEW schema.viewname, CREATE VIEW [schema].[viewname], etc.
            const viewMatch = stmt.match(
                /CREATE\s+(?:OR\s+ALTER\s+)?VIEW\s+(?:\[?(\w+)\]?\.)?\[?(\w+)\]?/i
            );

            if (viewMatch) {
                // If there's a dot in the view reference, group 1 is schema, group 2 is name
                // Otherwise, group 1 is undefined and group 2 is the name
                const schema = viewMatch[1] || 'dbo';
                const viewName = viewMatch[2];

                if (viewName) {
                    const viewId = generateId();
                    const viewKey = `${schema}.${viewName}`;
                    tableMap[viewKey] = viewId;

                    // Extract columns from the view definition
                    const columns = extractColumnsFromView(stmt);

                    // Create view object (as a table with isView: true)
                    tables.push({
                        id: viewId,
                        name: viewName,
                        schema: schema,
                        columns,
                        indexes: [], // Views don't have indexes
                        order: tables.length,
                        isView: true,
                    });
                }
            }
        }

        // Parse CREATE INDEX statements manually
        const createIndexStatements = statements.filter(
            (stmt) =>
                stmt.trim().toUpperCase().includes('CREATE') &&
                stmt.trim().toUpperCase().includes('INDEX')
        );

        for (const stmt of createIndexStatements) {
            const indexMatch = stmt.match(
                /CREATE\s+(UNIQUE\s+)?INDEX\s+\[?(\w+)\]?\s+ON\s+(?:\[?(\w+)\]?\.)??\[?(\w+)\]?\s*\(([^)]+)\)/i
            );
            if (indexMatch) {
                const [
                    ,
                    unique,
                    indexName,
                    schema = 'dbo',
                    tableName,
                    columnsStr,
                ] = indexMatch;
                const table = tables.find(
                    (t) => t.name === tableName && t.schema === schema
                );
                if (table) {
                    const columns = columnsStr
                        .split(',')
                        .map((c) => c.trim().replace(/\[|\]/g, ''));
                    table.indexes.push({
                        name: indexName,
                        columns,
                        unique: !!unique,
                    });
                }
            }
        }

        // Link relationships to ensure all targetTableId and sourceTableId fields are filled
        const validRelationships = linkRelationships(
            tables,
            relationships,
            tableMap
        );

        // Sort tables by dependency (for better visualization)
        const sortedTables = [...tables];
        sortedTables.sort((a, b) => a.order - b.order);

        return {
            tables: sortedTables,
            relationships: validRelationships,
        };
    } catch (error) {
        console.error('Error parsing SQL Server DDL:', error);
        throw new Error(`Error parsing SQL Server DDL: ${error}`);
    }
}

/**
 * Post-process the tables and relationships to ensure all targetTableId and sourceTableId fields are filled
 */
function linkRelationships(
    tables: SQLTable[],
    relationships: SQLForeignKey[],
    tableMap: Record<string, string>
): SQLForeignKey[] {
    // First, ensure all table keys are normalized
    const normalizedTableMap: Record<string, string> = {};
    for (const [key, id] of Object.entries(tableMap)) {
        // Normalize key format to ensure consistent lookups
        let normalizedKey = key;
        if (!key.includes('.')) {
            normalizedKey = `dbo.${key}`;
        }
        normalizedTableMap[normalizedKey.toLowerCase()] = id;

        // Also add without schema for fallback
        const tableName = key.includes('.') ? key.split('.')[1] : key;
        normalizedTableMap[tableName.toLowerCase()] = id;
    }

    // Add all tables to the normalized map
    for (const table of tables) {
        const tableKey = `${table.schema || 'dbo'}.${table.name}`;
        normalizedTableMap[tableKey.toLowerCase()] = table.id;
        normalizedTableMap[table.name.toLowerCase()] = table.id;
    }

    // Process all relationships
    const validRelationships = relationships.filter((rel) => {
        // Normalize keys for lookup
        const sourceTableKey = `${rel.sourceSchema || 'dbo'}.${rel.sourceTable}`;
        const targetTableKey = `${rel.targetSchema || 'dbo'}.${rel.targetTable}`;

        // Get the source table ID if it's not already set
        if (!rel.sourceTableId || rel.sourceTableId === '') {
            const sourceId =
                normalizedTableMap[sourceTableKey.toLowerCase()] ||
                normalizedTableMap[rel.sourceTable.toLowerCase()];

            if (sourceId) {
                rel.sourceTableId = sourceId;
            } else {
                return false;
            }
        }

        // Get the target table ID
        if (!rel.targetTableId || rel.targetTableId === '') {
            const targetId =
                normalizedTableMap[targetTableKey.toLowerCase()] ||
                normalizedTableMap[rel.targetTable.toLowerCase()];

            if (targetId) {
                rel.targetTableId = targetId;
            } else {
                return false;
            }
        }

        return true;
    });

    return validRelationships;
}
