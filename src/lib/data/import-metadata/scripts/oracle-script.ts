const CURRENT_SCHEMA = `SYS_CONTEXT('USERENV', 'CURRENT_SCHEMA')`;

/** A JSON array of one object for each row of the source */
const list = (entries: string[], source: string) => `(
        SELECT JSON_ARRAYAGG(JSON_OBJECT(
            ${entries.join(',\n            ')}
            RETURNING CLOB) RETURNING CLOB)
        ${source}
    ) FORMAT JSON`;

const key = (name: string, value: string) => `KEY '${name}' VALUE ${value}`;

const flag = (name: string, condition: string) =>
    key(
        name,
        `CASE WHEN ${condition} THEN 'true' ELSE 'false' END FORMAT JSON`
    );

/**
 * Oracle keeps defaults and index expressions in columns of the old type LONG,
 * which expressions cannot use. DBMS_XMLGEN reads them, for all rows at once.
 */
const longColumn = (query: string, columns: string) => `
    SELECT * FROM XMLTABLE('/ROWSET/ROW' PASSING DBMS_XMLGEN.GETXMLTYPE('
        ${query.replace(/'/g, "''")}
    ') COLUMNS ${columns})`;

/**
 * Works from Oracle 18c on, the first version whose JSON_OBJECT can return a
 * CLOB. Oracle builds the JSON, so any name, default or comment arrives as it is.
 */
export const oracleDBQuery = `/* Oracle 18c or later. This reads the current schema; to read another one, run this first:
   ALTER SESSION SET CURRENT_SCHEMA = OTHER_SCHEMA
   SQL*Plus and SQLcl cut long values off, unless you run this first:
   SET LONG 100000000 LONGCHUNKSIZE 32767 LINESIZE 32767 PAGESIZE 0 */
WITH own_tables AS (
    SELECT t.owner, t.table_name, t.partitioned
    FROM all_tables t
    WHERE t.owner = ${CURRENT_SCHEMA}
      AND t.temporary = 'N' AND t.nested = 'NO' AND t.secondary = 'N'
      AND COALESCE(t.dropped, 'NO') = 'NO' AND COALESCE(t.iot_type, 'IOT') = 'IOT'
      AND SUBSTR(t.table_name, 1, 5) NOT IN ('MLOG$', 'RUPD$')
      AND NOT EXISTS (SELECT 1 FROM all_mviews m WHERE m.owner = t.owner AND m.mview_name = t.table_name)
),
own_views AS (
    SELECT v.owner, v.view_name, 'VIEW' AS kind, c.comments
    FROM all_views v
    LEFT JOIN all_tab_comments c ON c.owner = v.owner AND c.table_name = v.view_name
    WHERE v.owner = ${CURRENT_SCHEMA}
    UNION ALL
    SELECT m.owner, m.mview_name, 'MATERIALIZED VIEW', c.comments
    FROM all_mviews m
    LEFT JOIN all_mview_comments c ON c.owner = m.owner AND c.mview_name = m.mview_name
    WHERE m.owner = ${CURRENT_SCHEMA}
),
view_sources AS (
    SELECT d.name, d.type, JSON_ARRAYAGG(JSON_OBJECT(
        KEY 'schema' VALUE d.referenced_owner, KEY 'table' VALUE d.referenced_name
        RETURNING CLOB) RETURNING CLOB) AS sources
    FROM all_dependencies d
    WHERE d.owner = ${CURRENT_SCHEMA} AND d.type IN ('VIEW', 'MATERIALIZED VIEW')
      AND d.referenced_type IN ('TABLE', 'VIEW', 'MATERIALIZED VIEW') AND d.referenced_name <> d.name
    GROUP BY d.name, d.type
),
column_defaults AS (${longColumn(
    `SELECT table_name, column_name, data_default FROM all_tab_cols
        WHERE owner = ${CURRENT_SCHEMA} AND default_length BETWEEN 1 AND 4000`,
    `table_name VARCHAR2(128) PATH 'TABLE_NAME', column_name VARCHAR2(128) PATH 'COLUMN_NAME',
        text VARCHAR2(4000) PATH 'DATA_DEFAULT'`
)}
),
index_expressions AS (${longColumn(
    `SELECT index_name, column_position, column_expression FROM all_ind_expressions
        WHERE table_owner = ${CURRENT_SCHEMA}`,
    `index_name VARCHAR2(128) PATH 'INDEX_NAME', column_position NUMBER PATH 'COLUMN_POSITION',
        text VARCHAR2(4000) PATH 'COLUMN_EXPRESSION'`
)}
)
SELECT JSON_OBJECT(
    KEY 'database_name' VALUE ${CURRENT_SCHEMA},
    KEY 'tables' VALUE ${list(
        [
            key('schema', 't.owner'),
            key('table', 't.table_name'),
            key(
                'type',
                `CASE t.partitioned WHEN 'YES' THEN 'PARTITIONED TABLE' ELSE 'TABLE' END`
            ),
            key('comment', 'c.comments'),
        ],
        `FROM own_tables t
        LEFT JOIN all_tab_comments c ON c.owner = t.owner AND c.table_name = t.table_name`
    )},
    KEY 'views' VALUE ${list(
        [
            key('schema', 'v.owner'),
            key('view_name', 'v.view_name'),
            flag('materialized', `v.kind = 'MATERIALIZED VIEW'`),
            key('comment', 'v.comments'),
            key('sources', 's.sources FORMAT JSON'),
        ],
        `FROM own_views v
        LEFT JOIN view_sources s ON s.name = v.view_name AND s.type = v.kind`
    )},
    KEY 'columns' VALUE ${list(
        [
            key('schema', 'c.owner'),
            key('table', 'c.table_name'),
            key('name', 'c.column_name'),
            // Invisible columns have no number of their own
            key(
                'ordinal_position',
                'COALESCE(c.column_id, 1000 + c.internal_column_id)'
            ),
            key(
                'type',
                `CASE
                WHEN c.data_type IN ('CHAR', 'VARCHAR2') AND c.char_used = 'C' THEN c.data_type || '(' || c.char_length || ' CHAR)'
                WHEN c.data_type IN ('CHAR', 'VARCHAR2', 'NCHAR', 'NVARCHAR2') THEN c.data_type || '(' || c.char_length || ')'
                WHEN c.data_type = 'RAW' THEN 'RAW(' || c.data_length || ')'
                WHEN c.data_type = 'FLOAT' THEN 'FLOAT(' || c.data_precision || ')'
                WHEN c.data_type = 'NUMBER' AND c.data_precision IS NOT NULL THEN 'NUMBER(' || c.data_precision || ',' || c.data_scale || ')'
                WHEN c.data_type = 'NUMBER' AND c.data_scale = 0 THEN 'NUMBER(38,0)'
                ELSE c.data_type
            END`
            ),
            flag('nullable', `c.nullable = 'Y'`),
            key(
                'default',
                `CASE WHEN c.identity_column = 'NO' AND c.virtual_column = 'NO' THEN d.text END`
            ),
            flag('is_identity', `c.identity_column = 'YES'`),
            flag('is_generated', `c.virtual_column = 'YES'`),
            key('comment', 'm.comments'),
        ],
        `FROM all_tab_cols c
        LEFT JOIN column_defaults d ON d.table_name = c.table_name AND d.column_name = c.column_name
        LEFT JOIN all_col_comments m ON m.owner = c.owner AND m.table_name = c.table_name AND m.column_name = c.column_name
        WHERE c.owner = ${CURRENT_SCHEMA} AND c.user_generated = 'YES'`
    )},
    KEY 'pk_info' VALUE ${list(
        [
            key('schema', 'k.owner'),
            key('table', 'k.table_name'),
            key('name', 'k.constraint_name'),
            key('column', 'c.column_name'),
            key('position', 'c.position'),
        ],
        `FROM all_constraints k
        JOIN all_cons_columns c ON c.owner = k.owner AND c.constraint_name = k.constraint_name
        WHERE k.owner = ${CURRENT_SCHEMA} AND k.constraint_type = 'P'`
    )},
    KEY 'fk_info' VALUE ${list(
        [
            key('schema', 'k.owner'),
            key('table', 'k.table_name'),
            key('foreign_key_name', 'k.constraint_name'),
            key('column', 'c.column_name'),
            key('position', 'c.position'),
            key('reference_schema', 'r.owner'),
            key('reference_table', 'r.table_name'),
            key('reference_column', 'rc.column_name'),
            key('fk_def', `'ON DELETE ' || k.delete_rule`),
        ],
        `FROM all_constraints k
        JOIN all_cons_columns c ON c.owner = k.owner AND c.constraint_name = k.constraint_name
        JOIN all_constraints r ON r.owner = k.r_owner AND r.constraint_name = k.r_constraint_name
        JOIN all_cons_columns rc ON rc.owner = r.owner AND rc.constraint_name = r.constraint_name AND rc.position = c.position
        WHERE k.owner = ${CURRENT_SCHEMA} AND k.constraint_type = 'R'`
    )},
    KEY 'indexes' VALUE ${list(
        [
            key('schema', 'i.table_owner'),
            key('table', 'i.table_name'),
            key('name', 'i.index_name'),
            // A descending column is an expression too, with only its name
            key(
                'column',
                `CASE WHEN e.text IS NULL THEN c.column_name ELSE REGEXP_SUBSTR(e.text, '^"([^"]+)"$', 1, 1, NULL, 1) END`
            ),
            key('column_position', 'c.column_position'),
            flag('unique', `i.uniqueness = 'UNIQUE'`),
            key('index_type', `REPLACE(i.index_type, 'FUNCTION-BASED ', '')`),
        ],
        `FROM all_indexes i
        JOIN all_ind_columns c ON c.index_owner = i.owner AND c.index_name = i.index_name
        LEFT JOIN index_expressions e ON e.index_name = c.index_name AND e.column_position = c.column_position
        WHERE i.table_owner = ${CURRENT_SCHEMA} AND i.index_type NOT IN ('LOB', 'CLUSTER', 'IOT - TOP')
          AND NOT EXISTS (
              SELECT 1 FROM all_constraints k
              WHERE k.owner = i.table_owner AND k.table_name = i.table_name
                AND k.constraint_type = 'P' AND k.index_name = i.index_name
          )`
    )},
    KEY 'check_constraints' VALUE ${list(
        [
            key('schema', 'k.owner'),
            key('table', 'k.table_name'),
            key('expression', 'k.search_condition_vc'),
        ],
        `FROM all_constraints k
        WHERE k.owner = ${CURRENT_SCHEMA} AND k.constraint_type = 'C'
          AND NOT REGEXP_LIKE(k.search_condition_vc, '^"[^"]+" IS NOT NULL$')`
    )}
    RETURNING CLOB
) AS metadata_json_to_import
FROM dual;`;
