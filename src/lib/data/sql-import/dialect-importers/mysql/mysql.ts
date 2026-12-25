import { generateId } from '@/lib/utils';
import type {
    SQLParserResult,
    SQLTable,
    SQLColumn,
    SQLForeignKey,
    SQLCheckConstraint,
} from '../../common';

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
    // CHECK (expression) or CONSTRAINT name CHECK (expression)
    const checkPattern = /(?:CONSTRAINT\s+(?:`[^`]+`|[^\s]+)\s+)?CHECK\s*\(/gi;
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

// Helper to extract statements from PostgreSQL dump
function extractStatements(sqlContent: string): string[] {
    const statements: string[] = [];
    let currentStatement = '';
    const lines = sqlContent.split('\n');

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();

        // Skip comments and empty lines
        if (line.startsWith('--') || line === '') {
            continue;
        }

        // Add line to current statement
        currentStatement += line + ' ';

        // If line ends with semicolon, consider statement complete
        if (line.endsWith(';')) {
            statements.push(currentStatement.trim());
            currentStatement = '';
        }
    }

    // Handle any remaining statement
    if (currentStatement.trim()) {
        statements.push(currentStatement.trim());
    }

    return statements;
}

/**
 * Extract columns from a CREATE VIEW statement
 * Views can have explicit column names or derive them from the SELECT
 */
function extractColumnsFromView(sql: string): SQLColumn[] {
    const columns: SQLColumn[] = [];

    // First, try to extract explicit column list from CREATE VIEW viewname (col1, col2, ...) AS
    const explicitColumnsMatch = sql.match(
        /CREATE\s+(?:OR\s+REPLACE\s+)?(?:ALGORITHM\s*=\s*\w+\s+)?(?:DEFINER\s*=\s*[^\s]+\s+)?(?:SQL\s+SECURITY\s+\w+\s+)?VIEW\s+(?:`?[^`\s.]+`?\.)?`?[^`\s.(]+`?\s*\(([^)]+)\)\s*AS/i
    );

    if (explicitColumnsMatch) {
        // Parse explicit column list
        const columnList = explicitColumnsMatch[1];
        const columnNames = columnList
            .split(',')
            .map((col) => col.trim().replace(/^[`'"]+|[`'"]+$/g, ''));

        for (const colName of columnNames) {
            if (colName) {
                columns.push({
                    name: colName,
                    type: 'text', // Default type for views since we don't know the actual type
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

            // Check for alias: ... AS `name` or ... AS name
            const aliasMatch = part.match(/\s+AS\s+[`'"']?(\w+)[`'"']?\s*$/i);
            if (aliasMatch) {
                columnName = aliasMatch[1];
            } else {
                // Try to extract the column reference
                const colRefMatch = part.match(
                    /(?:[\w`"]+\.)?[`'"']?(\w+)[`'"']?\s*$/
                );
                if (colRefMatch) {
                    columnName = colRefMatch[1];
                }
            }

            if (columnName && columnName !== '*') {
                columns.push({
                    name: columnName,
                    type: 'text',
                    nullable: true,
                    primaryKey: false,
                    unique: false,
                });
            }
        }
    }

    return columns;
}

// Function to extract columns from a CREATE TABLE statement using regex
function extractColumnsFromCreateTable(statement: string): SQLColumn[] {
    const columns: SQLColumn[] = [];

    // Extract everything between the first opening and last closing parenthesis
    const columnMatch = statement.match(/CREATE\s+TABLE.*?\((.*)\)[^)]*;$/s);
    if (!columnMatch || !columnMatch[1]) {
        return columns;
    }

    const columnDefs = columnMatch[1].trim();
    // Split by commas, but not those within parentheses (for nested type definitions)
    const columnLines = columnDefs.split(/,(?![^(]*\))/);

    for (const columnLine of columnLines) {
        const line = columnLine.trim();
        // Skip constraints at the table level
        if (
            line.toUpperCase().startsWith('CONSTRAINT') ||
            line.toUpperCase().startsWith('PRIMARY KEY') ||
            line.toUpperCase().startsWith('FOREIGN KEY') ||
            line.toUpperCase().startsWith('UNIQUE')
        ) {
            continue;
        }

        // Extract column name and definition
        const columnNameMatch = line.match(/^"?([^"\s]+)"?\s+(.+)$/);
        if (columnNameMatch) {
            const columnName = columnNameMatch[1];
            const definition = columnNameMatch[2];

            // Determine if column is nullable
            const nullable = !definition.toUpperCase().includes('NOT NULL');

            // Determine if column is primary key
            const primaryKey = definition.toUpperCase().includes('PRIMARY KEY');

            // Extract data type
            const typeMatch = definition.match(/^([^\s(]+)(?:\(([^)]+)\))?/);
            const dataType = typeMatch ? typeMatch[1] : '';

            // Extract default value
            let defaultValue: string | undefined;
            const defaultMatch = definition.match(
                /DEFAULT\s+('[^']*'|"[^"]*"|NULL|CURRENT_TIMESTAMP|\S+)/i
            );
            if (defaultMatch) {
                defaultValue = defaultMatch[1];
            }

            // Check for AUTO_INCREMENT
            const increment = definition
                .toUpperCase()
                .includes('AUTO_INCREMENT');

            columns.push({
                name: columnName,
                type: dataType,
                nullable,
                primaryKey,
                unique: definition.toUpperCase().includes('UNIQUE'),
                default: defaultValue,
                increment,
            });
        }
    }

    return columns;
}

// Process PostgreSQL pg_dump CREATE INDEX statements
function processCreateIndexStatement(
    statement: string,
    tableMap: Record<string, string>,
    tables: SQLTable[]
): void {
    if (
        !statement.startsWith('CREATE INDEX') &&
        !statement.startsWith('CREATE UNIQUE INDEX')
    ) {
        return;
    }

    try {
        // Determine if the index is unique
        const isUnique = statement.startsWith('CREATE UNIQUE INDEX');

        // Extract index name
        const indexNameRegex = /CREATE (?:UNIQUE )?INDEX\s+"?([^"\s]+)"?/i;
        const indexNameMatch = statement.match(indexNameRegex);
        const indexName = indexNameMatch ? indexNameMatch[1] : '';

        if (!indexName) {
            return;
        }

        // Extract table name and schema
        const tableRegex = /ON\s+(?:"?([^"\s.]+)"?\.)?(?:"?([^"\s.(]+)"?)/i;
        const tableMatch = statement.match(tableRegex);

        if (!tableMatch) {
            return;
        }

        const tableSchema = tableMatch[1] || '';
        const tableName = tableMatch[2];

        // Extract index columns
        const columnsRegex = /\(\s*([^)]+)\)/i;
        const columnsMatch = statement.match(columnsRegex);

        if (!columnsMatch) {
            return;
        }

        // Parse columns (handle function-based indexes, etc.)
        const columnsStr = columnsMatch[1];
        // This is a simplified approach - advanced indexes may need more complex parsing
        const indexColumns = columnsStr.split(',').map((col) => {
            // Extract basic column name, handling possible expressions
            const colName = col
                .trim()
                .replace(/^"(.*)"$/, '$1')
                .replace(/^\s*"?([^"\s(]+)"?\s*.*$/, '$1'); // Get just the column name part
            return colName;
        });

        if (indexColumns.length === 0) {
            return;
        }

        // Find the table
        const tableKey = `${tableSchema ? tableSchema + '.' : ''}${tableName}`;
        const tableId = tableMap[tableKey];

        if (!tableId) {
            return;
        }

        const table = tables.find((t) => t.id === tableId);
        if (!table) {
            return;
        }

        // Check if a similar index already exists (to avoid duplicates)
        const existingIndex = table.indexes.find(
            (idx) =>
                idx.name === indexName ||
                (idx.columns.length === indexColumns.length &&
                    idx.columns.every((col, i) => col === indexColumns[i]))
        );

        if (!existingIndex) {
            table.indexes.push({
                name: indexName,
                columns: indexColumns,
                unique: isUnique,
            });
        }
    } catch (error) {
        console.error('Error processing CREATE INDEX statement:', error);
    }
}

/**
 * Detects if a CREATE TABLE statement contains inline REFERENCES (PostgreSQL-style)
 * which is not supported in MySQL
 */
function detectInlineReferences(sqlContent: string): {
    found: boolean;
    line: number;
} {
    const lines = sqlContent.split('\n');
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        // Match column definitions with inline REFERENCES
        if (/\w+\s+\w+\s+(?:PRIMARY\s+KEY\s+)?REFERENCES\s+/i.test(line)) {
            return { found: true, line: i + 1 };
        }
    }
    return { found: false, line: 0 };
}

export async function fromMySQL(sqlContent: string): Promise<SQLParserResult> {
    // Check for inline REFERENCES before proceeding
    const { found, line } = detectInlineReferences(sqlContent);
    if (found) {
        throw new Error(
            `MySQL does not support inline REFERENCES in column definitions (line ${line}). Please use FOREIGN KEY constraints instead:\n\nCREATE TABLE UserProfile (\n    user_id INT PRIMARY KEY,\n    bio TEXT,\n    avatar_url VARCHAR(255),\n    FOREIGN KEY (user_id) REFERENCES Users(id)\n);`
        );
    }

    const tables: SQLTable[] = [];
    const relationships: SQLForeignKey[] = [];
    const tableMap: Record<string, string> = {}; // Maps table name to its ID
    const addedRelationships = new Set<string>();

    try {
        // Extract SQL statements from the dump
        const statements = extractStatements(sqlContent);

        // First pass: process CREATE TABLE statements
        for (const statement of statements) {
            const trimmedStmt = statement.trim();
            // Process only CREATE TABLE statements
            if (trimmedStmt.toUpperCase().startsWith('CREATE TABLE')) {
                const tableMatch = trimmedStmt.match(
                    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([^`\s(]+)`?\s*\(/i
                );
                if (tableMatch) {
                    const tableName = tableMatch[1];
                    const tableId = generateId();
                    tableMap[tableName] = tableId;

                    const extractedColumns =
                        extractColumnsFromCreateTable(trimmedStmt);
                    if (extractedColumns.length > 0) {
                        const checkConstraints =
                            extractCheckConstraintsFromCreateTable(trimmedStmt);
                        tables.push({
                            id: tableId,
                            name: tableName,
                            schema: undefined,
                            columns: extractedColumns,
                            indexes: [],
                            checkConstraints:
                                checkConstraints.length > 0
                                    ? checkConstraints
                                    : undefined,
                            order: tables.length,
                        });
                    }
                }
            }
        }

        // Second pass: process CREATE VIEW statements
        for (const statement of statements) {
            const trimmedStmt = statement.trim();
            const upperStmt = trimmedStmt.toUpperCase();

            if (
                upperStmt.startsWith('CREATE VIEW') ||
                upperStmt.startsWith('CREATE OR REPLACE VIEW') ||
                upperStmt.includes('CREATE VIEW') ||
                upperStmt.includes('CREATE OR REPLACE VIEW')
            ) {
                // Extract view name - handle MySQL syntax with ALGORITHM, DEFINER, etc.
                const viewMatch = trimmedStmt.match(
                    /CREATE\s+(?:OR\s+REPLACE\s+)?(?:ALGORITHM\s*=\s*\w+\s+)?(?:DEFINER\s*=\s*[^\s]+\s+)?(?:SQL\s+SECURITY\s+\w+\s+)?VIEW\s+(?:`?([^`\s.]+)`?\.)?`?([^`\s.(]+)`?/i
                );

                if (viewMatch) {
                    const database = viewMatch[1] || '';
                    const viewName = viewMatch[2].replace(/`/g, '');

                    if (viewName) {
                        const viewId = generateId();
                        tableMap[viewName] = viewId;
                        if (database) {
                            tableMap[`${database}.${viewName}`] = viewId;
                        }

                        // Extract columns from the view definition
                        const columns = extractColumnsFromView(trimmedStmt);

                        // Create view object (as a table with isView: true)
                        tables.push({
                            id: viewId,
                            name: viewName,
                            schema: database || undefined,
                            columns,
                            indexes: [], // Views don't have indexes
                            order: tables.length,
                            isView: true,
                        });
                    }
                }
            }
        }

        // Third pass: process CREATE INDEX statements
        for (const statement of statements) {
            const trimmedStmt = statement.trim();
            if (
                trimmedStmt.toUpperCase().startsWith('CREATE INDEX') ||
                trimmedStmt.toUpperCase().startsWith('CREATE UNIQUE INDEX')
            ) {
                processCreateIndexStatement(trimmedStmt, tableMap, tables);
            }
        }

        // Fourth pass: process ALTER TABLE statements for foreign keys
        for (const statement of statements) {
            const trimmedStmt = statement.trim();
            if (
                trimmedStmt.toUpperCase().startsWith('ALTER TABLE') &&
                trimmedStmt.toUpperCase().includes('FOREIGN KEY')
            ) {
                try {
                    // Extract table name and schema
                    const tableRegex =
                        /ALTER TABLE\s+(?:`?([^`\s.]+)`?\.)?`?([^`\s.(]+)`?\s+/i;
                    const tableMatch = statement.match(tableRegex);

                    if (!tableMatch) continue;

                    const databaseName = tableMatch[1] || '';
                    const sourceTable = tableMatch[2];

                    // Look for source table in tableMap - try with and without database prefix
                    let sourceTableId = tableMap[sourceTable];
                    if (!sourceTableId && databaseName) {
                        sourceTableId =
                            tableMap[`${databaseName}.${sourceTable}`];
                    }
                    if (!sourceTableId) {
                        continue;
                    }

                    // Extract constraint name if it exists
                    let constraintName = '';
                    const constraintMatch = statement.match(
                        /ADD CONSTRAINT\s+`?([^`\s(]+)`?\s+/i
                    );
                    if (constraintMatch) {
                        constraintName = constraintMatch[1].replace(/`/g, '');
                    }

                    // Extract source columns
                    const sourceColMatch = statement.match(
                        /FOREIGN KEY\s*\(([^)]+)\)/i
                    );
                    if (!sourceColMatch) continue;

                    const sourceColumns = sourceColMatch[1]
                        .split(',')
                        .map((col) => col.trim().replace(/`/g, ''));

                    // Extract target table and columns
                    const targetMatch = statement.match(
                        /REFERENCES\s+(?:`?([^`\s.]+)`?\.)?`?([^`\s(]+)`?\s*\(([^)]+)\)/i
                    );
                    if (!targetMatch) continue;

                    const targetDatabase = targetMatch[1] || '';
                    const targetTable = targetMatch[2];
                    const targetColumns = targetMatch[3]
                        .split(',')
                        .map((col) => col.trim().replace(/`/g, ''));

                    // Try to find target table with and without database prefix
                    let targetTableId = tableMap[targetTable];
                    if (!targetTableId && targetDatabase) {
                        targetTableId =
                            tableMap[`${targetDatabase}.${targetTable}`];
                    }

                    if (!targetTableId) {
                        continue;
                    }

                    // Extract ON DELETE and ON UPDATE actions
                    let updateAction: string | undefined;
                    let deleteAction: string | undefined;

                    const onDeleteMatch = statement.match(
                        /ON DELETE\s+([A-Z\s]+?)(?=\s+ON|\s*$)/i
                    );
                    if (onDeleteMatch) {
                        deleteAction = onDeleteMatch[1].trim();
                    }

                    const onUpdateMatch = statement.match(
                        /ON UPDATE\s+([A-Z\s]+?)(?=\s+ON|\s*$)/i
                    );
                    if (onUpdateMatch) {
                        updateAction = onUpdateMatch[1].trim();
                    }

                    // Create the foreign key relationships
                    for (
                        let i = 0;
                        i <
                        Math.min(sourceColumns.length, targetColumns.length);
                        i++
                    ) {
                        const fk: SQLForeignKey = {
                            name:
                                constraintName ||
                                `${sourceTable}_${sourceColumns[i]}_fkey`,
                            sourceTable,
                            sourceColumn: sourceColumns[i],
                            targetTable,
                            targetColumn: targetColumns[i],
                            sourceTableId,
                            targetTableId,
                            updateAction,
                            deleteAction,
                        };

                        relationships.push(fk);
                        // Track this relationship to avoid duplicates from regex fallback
                        addedRelationships.add(
                            `${fk.sourceTable}.${fk.sourceColumn}-${fk.targetTable}.${fk.targetColumn}`
                        );
                    }
                } catch (fkError) {
                    console.error(
                        'Error processing foreign key in ALTER TABLE:',
                        fkError
                    );

                    // Error handling without logging
                }
            }
        }

        findForeignKeysUsingRegex(
            sqlContent,
            tableMap,
            relationships,
            addedRelationships
        );

        return { tables, relationships };
    } catch (error) {
        console.error('Error in MySQL dump parser:', error);

        throw new Error(
            `Error parsing MySQL dump: ${(error as Error).message}`
        );
    }
}

function findForeignKeysUsingRegex(
    sqlContent: string,
    tableMap: Record<string, string>,
    relationships: SQLForeignKey[],
    addedRelationships: Set<string>
): void {
    // Normalize SQL content: replace multiple whitespaces and newlines with single space
    const normalizedSQL = sqlContent
        .replace(/\s+/g, ' ')
        // Replace common bracket/brace formatting issues
        .replace(/\[\s*(\d+)\s*\]/g, '[$1]')
        .replace(/\{\s*(\d+)\s*\}/g, '{$1}')
        // Normalize commas and parentheses to help regex matching
        .replace(/\s*,\s*/g, ', ')
        .replace(/\s*\(\s*/g, ' (')
        .replace(/\s*\)\s*/g, ') ')
        // Ensure spaces around keywords
        .replace(/\bREFERENCES\b/g, ' REFERENCES ')
        .replace(/\bINT\b/g, ' INT ')
        .replace(/\bPRIMARY\s+KEY\b/g, ' PRIMARY KEY ')
        .replace(/\bUNIQUE\b/g, ' UNIQUE ')
        .replace(/\bFOREIGN\s+KEY\b/g, ' FOREIGN KEY ')
        .replace(/\bENGINE\s*=\s*InnoDB\b/gi, ' ENGINE=InnoDB ');

    // First extract all table names to ensure they're in the tableMap
    const tableNamePattern =
        /CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+(?:`?([^`\s.]+)`?\.)?(?:`([^`]+)`|([A-Za-z0-9_]+))/gi;
    let match;

    tableNamePattern.lastIndex = 0;
    while ((match = tableNamePattern.exec(normalizedSQL)) !== null) {
        const schemaName = match[1] || 'public';
        const tableName = match[2] || match[3]; // match[2] for backtick quoted, match[3] for unquoted

        // Skip invalid table names
        if (!tableName || tableName.toUpperCase() === 'CREATE') continue;

        // Ensure the table is in our tableMap
        const tableKey = `${schemaName}.${tableName}`;
        if (!tableMap[tableKey]) {
            const tableId = generateId();
            tableMap[tableKey] = tableId;
        }
    }

    // Now process each CREATE TABLE statement separately to find REFERENCES
    const createTableStatements = normalizedSQL.split(';');
    for (const stmt of createTableStatements) {
        if (!stmt.trim().toUpperCase().startsWith('CREATE TABLE')) continue;

        // Extract the table name from the CREATE TABLE statement
        const tableMatch = stmt.match(
            /CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+(?:`?([^`\s.]+)`?\.)?(?:`([^`]+)`|([A-Za-z0-9_]+))/i
        );
        if (!tableMatch) continue;

        const sourceSchema = tableMatch[1] || 'public';
        const sourceTable = tableMatch[2] || tableMatch[3];
        if (!sourceTable) continue;

        // Check if this table has a composite primary key that includes the foreign key columns
        const pkMatch = stmt.match(/PRIMARY\s+KEY\s*\(\s*([^)]+)\)/i);
        const pkColumns = pkMatch
            ? pkMatch[1]
                  .split(',')
                  .map((col) => col.trim().replace(/[`'"]/g, ''))
            : [];

        // Find single-column PRIMARY KEY declarations
        const singlePkPattern =
            /`?(\w+)`?\s+(?:INT|INTEGER|BIGINT|SMALLINT)(?:\([^)]*\))?\s+PRIMARY\s+KEY\b/gi;
        let pkMatch2;
        while ((pkMatch2 = singlePkPattern.exec(stmt)) !== null) {
            const pkCol = pkMatch2[1];
            if (!pkColumns.includes(pkCol)) {
                pkColumns.push(pkCol);
            }
        }

        // Find FOREIGN KEY constraints
        const fkPattern =
            /FOREIGN\s+KEY\s*\(\s*`?(\w+)`?\s*\)\s*REFERENCES\s+(?:`?([^`\s.]+)`?|(\w+))\s*\(\s*`?(\w+)`?\s*\)/gi;
        let fkMatch;
        while ((fkMatch = fkPattern.exec(stmt)) !== null) {
            const sourceColumn = fkMatch[1];
            const targetTable = fkMatch[2] || fkMatch[3]; // fkMatch[2] for backtick quoted, fkMatch[3] for unquoted
            const targetColumn = fkMatch[4];

            // Skip if any part is invalid
            if (!sourceColumn || !targetTable || !targetColumn) {
                continue;
            }

            // Create a unique key to track this relationship
            const relationshipKey = `${sourceTable}.${sourceColumn}-${targetTable}.${targetColumn}`;

            // Skip if we've already added this relationship
            if (addedRelationships.has(relationshipKey)) {
                continue;
            }

            // Get table IDs - try multiple key formats
            // Tables might be stored as just "tableName" or "schema.tableName"
            const sourceTableId =
                tableMap[sourceTable] ||
                tableMap[`${sourceSchema}.${sourceTable}`];
            const targetTableId =
                tableMap[targetTable] ||
                tableMap[`${sourceSchema}.${targetTable}`];

            // Skip if either table ID is missing
            if (!sourceTableId || !targetTableId) {
                continue;
            }

            // Check if this is a one-to-one relationship
            const isUnique =
                stmt.toLowerCase().includes(`unique (${sourceColumn})`) ||
                stmt.toLowerCase().includes(`unique(\`${sourceColumn}\`)`) ||
                stmt.toLowerCase().includes(`unique key (${sourceColumn})`) ||
                stmt
                    .toLowerCase()
                    .includes(`unique key(\`${sourceColumn}\`)`) ||
                (pkColumns.length === 1 && pkColumns[0] === sourceColumn);

            // For one-to-one relationships, both sides are 'one'
            const sourceCardinality = isUnique ? 'one' : 'many';
            const targetCardinality = 'one'; // Referenced PK is always one

            // Add the relationship
            relationships.push({
                name: `FK_${sourceTable}_${sourceColumn}_${targetTable}`,
                sourceTable,
                sourceSchema,
                sourceColumn,
                targetTable,
                targetSchema: sourceSchema,
                targetColumn,
                sourceTableId,
                targetTableId,
                sourceCardinality,
                targetCardinality,
            });

            addedRelationships.add(relationshipKey);
        }
    }
}
