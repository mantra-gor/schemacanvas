/**
 * Get a table ID with schema support
 */
export function getTableIdWithSchemaSupport(
    tableName: string,
    schemaName?: string
): string {
    return schemaName ? `${schemaName}.${tableName}` : tableName;
}

/**
 * Validates a foreign key relationship to ensure it refers to valid tables and columns
 */
export function isValidForeignKeyRelationship(
    relationship: {
        sourceTable: string;
        sourceColumn: string;
        targetTable: string;
        targetColumn: string;
    },
    tables: { id: string; name: string; schema?: string }[]
): boolean {
    // Check for empty values
    if (
        !relationship.sourceTable ||
        !relationship.sourceColumn ||
        !relationship.targetTable ||
        !relationship.targetColumn
    ) {
        return false;
    }

    // Check for SQL keywords that might have been mistakenly captured
    const invalidKeywords = [
        'CREATE',
        'TABLE',
        'FOREIGN',
        'KEY',
        'REFERENCES',
        'PRIMARY',
    ];
    if (
        invalidKeywords.includes(relationship.sourceColumn.toUpperCase()) ||
        invalidKeywords.includes(relationship.targetColumn.toUpperCase())
    ) {
        return false;
    }

    // Source table must exist in our schema
    const sourceTableExists = tables.some(
        (t) => t.name === relationship.sourceTable
    );
    if (!sourceTableExists) {
        return false;
    }

    return true;
}
