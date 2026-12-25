/** `[...]` for the rows of a query; FOR JSON returns NULL without any */
const list = (query: string) => `JSON_QUERY(ISNULL((
        ${query}
        FOR JSON PATH
    ), '[]'))`;

const schemaOf = (alias: string) =>
    `JOIN sys.schemas s ON s.schema_id = ${alias}.schema_id`;

const commentOn = (object: string, column: string) =>
    `LEFT JOIN sys.extended_properties e
          ON e.class = 1 AND e.major_id = ${object} AND e.minor_id = ${column} AND e.name = 'MS_Description'`;

/**
 * Works from SQL Server 2016 on and in Azure SQL. SQL Server builds the JSON,
 * so any name, default or comment arrives as it is, and NULL is left out.
 */
export const sqlServerQuery = `/* SQL Server 2016 or later, Azure SQL */
SELECT (SELECT
    DB_NAME() AS database_name,
    ${list(`SELECT s.name AS [schema], t.name AS [table], CAST(e.value AS nvarchar(max)) AS comment,
            CASE WHEN EXISTS (
                SELECT 1 FROM sys.indexes i
                JOIN sys.partition_schemes p ON p.data_space_id = i.data_space_id
                WHERE i.object_id = t.object_id AND i.index_id < 2
            ) THEN 'PARTITIONED TABLE' ELSE 'TABLE' END AS type
        FROM sys.tables t
        ${schemaOf('t')}
        ${commentOn('t.object_id', '0')}
        WHERE t.is_ms_shipped = 0 AND t.name <> 'sysdiagrams'`)} AS tables,
    ${list(`SELECT s.name AS [schema], v.name AS view_name, CAST(e.value AS nvarchar(max)) AS comment,
            OBJECT_DEFINITION(v.object_id) AS view_definition
        FROM sys.views v
        ${schemaOf('v')}
        ${commentOn('v.object_id', '0')}
        WHERE v.is_ms_shipped = 0`)} AS views,
    ${list(`SELECT s.name AS [schema], o.name AS [table], c.name AS name, c.column_id AS ordinal_position,
            b.name + CASE
                WHEN b.name IN ('char', 'varchar', 'binary', 'varbinary', 'nchar', 'nvarchar') THEN
                    CASE
                        WHEN c.max_length = -1 THEN '(max)'
                        WHEN b.name LIKE 'n%' THEN CONCAT('(', c.max_length / 2, ')')
                        ELSE CONCAT('(', c.max_length, ')')
                    END
                WHEN b.name IN ('decimal', 'numeric') THEN CONCAT('(', c.[precision], ',', c.[scale], ')')
                WHEN b.name IN ('time', 'datetime2', 'datetimeoffset') THEN CONCAT('(', c.[scale], ')')
                ELSE ''
            END AS type,
            c.is_nullable AS nullable, d.definition AS [default],
            c.is_identity, c.is_computed AS is_generated,
            CASE WHEN c.collation_name COLLATE DATABASE_DEFAULT
                <> CONVERT(nvarchar(128), DATABASEPROPERTYEX(DB_NAME(), 'Collation')) COLLATE DATABASE_DEFAULT
                THEN c.collation_name END AS collation,
            CAST(e.value AS nvarchar(max)) AS comment
        FROM sys.columns c
        JOIN sys.objects o ON o.object_id = c.object_id AND o.type IN ('U', 'V') AND o.is_ms_shipped = 0
        ${schemaOf('o')}
        JOIN sys.types y ON y.user_type_id = c.user_type_id
        /* The type behind an alias type */
        CROSS APPLY (SELECT CASE WHEN y.is_assembly_type = 1 THEN y.name ELSE TYPE_NAME(c.system_type_id) END AS name) b
        LEFT JOIN sys.default_constraints d ON d.object_id = c.default_object_id
        ${commentOn('c.object_id', 'c.column_id')}`)} AS columns,
    ${list(`SELECT s.name AS [schema], t.name AS [table], k.name AS name, c.name AS [column], x.key_ordinal AS position
        FROM sys.key_constraints k
        JOIN sys.tables t ON t.object_id = k.parent_object_id
        ${schemaOf('t')}
        JOIN sys.index_columns x ON x.object_id = t.object_id AND x.index_id = k.unique_index_id AND x.key_ordinal > 0
        JOIN sys.columns c ON c.object_id = x.object_id AND c.column_id = x.column_id
        WHERE k.type = 'PK'`)} AS pk_info,
    ${list(`SELECT s.name AS [schema], t.name AS [table], f.name AS foreign_key_name,
            c.name AS [column], x.constraint_column_id AS position,
            SCHEMA_NAME(r.schema_id) AS reference_schema, r.name AS reference_table, rc.name AS reference_column,
            CONCAT('ON DELETE ', f.delete_referential_action_desc, ' ON UPDATE ', f.update_referential_action_desc) AS fk_def
        FROM sys.foreign_keys f
        JOIN sys.tables t ON t.object_id = f.parent_object_id
        ${schemaOf('t')}
        JOIN sys.tables r ON r.object_id = f.referenced_object_id
        JOIN sys.foreign_key_columns x ON x.constraint_object_id = f.object_id
        JOIN sys.columns c ON c.object_id = x.parent_object_id AND c.column_id = x.parent_column_id
        JOIN sys.columns rc ON rc.object_id = x.referenced_object_id AND rc.column_id = x.referenced_column_id`)} AS fk_info,
    ${list(`SELECT s.name AS [schema], o.name AS [table], i.name AS name, c.name AS [column],
            CASE WHEN x.key_ordinal > 0 THEN x.key_ordinal ELSE x.index_column_id END AS column_position,
            i.is_unique AS [unique], i.type_desc AS index_type, i.has_filter AS is_partial
        FROM sys.indexes i
        JOIN sys.objects o ON o.object_id = i.object_id AND o.type IN ('U', 'V') AND o.is_ms_shipped = 0
        ${schemaOf('o')}
        JOIN sys.index_columns x ON x.object_id = i.object_id AND x.index_id = i.index_id
        JOIN sys.columns c ON c.object_id = x.object_id AND c.column_id = x.column_id
        /* Types 1 and 2 have key columns; the others, like columnstore, only list columns */
        WHERE i.is_primary_key = 0 AND i.is_hypothetical = 0 AND (x.key_ordinal > 0 OR i.type NOT IN (1, 2))`)} AS indexes,
    ${list(`SELECT s.name AS [schema], t.name AS [table], k.definition AS expression
        FROM sys.check_constraints k
        JOIN sys.tables t ON t.object_id = k.parent_object_id
        ${schemaOf('t')}`)} AS check_constraints
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER
) AS metadata_json_to_import;`;
