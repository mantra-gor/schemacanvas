interface CatalogQueryOptions {
    title: string;
    /** Which schemas `n` belong to the user, besides the usual ones */
    schemas?: string;
    /** Which columns `a` belong to the user */
    columns?: string;
    /** More relations to join to a column `a`, and its type as text */
    columnJoin?: string;
    columnType?: string;
    /** The kind of an index `i` with the method `m` */
    indexType?: string;
    /** Which check constraints `k` belong to the user */
    checks?: string;
}

/**
 * Reads the catalog of one PostgreSQL or CockroachDB database. The database
 * builds the JSON, so any name, default or comment arrives as it is. Columns
 * that newer versions added to the catalog are read through row_to_json, which
 * gives NULL where they are missing.
 *
 * Without double quotes, dollar signs, backslashes and exclamation marks the
 * query can also stand between double quotes in a shell. Its result is one
 * line, which survives being copied out of any client.
 */
export const buildCatalogQuery = ({
    title,
    schemas,
    columns,
    columnJoin,
    columnType = 'format_type(a.atttypid, a.atttypmod)',
    indexType = 'm.amname',
    checks,
}: CatalogQueryOptions): string => {
    const ownColumn = columns ? ` AND ${columns}` : '';

    return `/* ${title} */
WITH relations AS (
    SELECT c.oid, n.nspname, c.relname, c.relkind
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind IN ('r', 'p', 'f', 'v', 'm')
      AND n.nspname <> 'information_schema'
      AND left(n.nspname, 3) <> 'pg_'
      AND COALESCE(row_to_json(c) ->> 'relispartition', 'false') = 'false'
      AND NOT EXISTS (
          SELECT 1 FROM pg_catalog.pg_depend e
          WHERE e.classid = 'pg_catalog.pg_class'::regclass AND e.objid = c.oid AND e.deptype = 'e'
      )${
          schemas
              ? `
      AND ${schemas}`
              : ''
      }
),
types AS (
    SELECT t.oid, n.nspname, t.typname, t.typtype, t.typrelid, t.typbasetype, t.typtypmod, t.typnotnull, t.typdefault
    FROM pg_catalog.pg_type t
    JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
    LEFT JOIN pg_catalog.pg_class c ON c.oid = t.typrelid
    WHERE (t.typtype IN ('e', 'd') OR (t.typtype = 'c' AND c.relkind = 'c'))
      AND n.nspname <> 'information_schema'
      AND left(n.nspname, 3) <> 'pg_'
      AND NOT EXISTS (
          SELECT 1 FROM pg_catalog.pg_depend e
          WHERE e.classid = 'pg_catalog.pg_type'::regclass AND e.objid = t.oid AND e.deptype = 'e'
      )${
          schemas
              ? `
      AND ${schemas}`
              : ''
      }
)
SELECT replace(json_build_object(
    'database_name', current_database(),
    'tables', (
        SELECT COALESCE(json_agg(json_build_object(
            'schema', r.nspname,
            'table', r.relname,
            'type', CASE r.relkind WHEN 'p' THEN 'PARTITIONED TABLE' ELSE 'TABLE' END,
            'comment', obj_description(r.oid, 'pg_class')
        ) ORDER BY r.nspname, r.relname), '[]')
        FROM relations r
        WHERE r.relkind IN ('r', 'p', 'f')
    ),
    'views', (
        SELECT COALESCE(json_agg(json_build_object(
            'schema', r.nspname,
            'view_name', r.relname,
            'materialized', r.relkind = 'm',
            'comment', obj_description(r.oid, 'pg_class'),
            'sources', (
                SELECT COALESCE(json_agg(json_build_object('schema', s.nspname, 'table', s.relname)), '[]')
                FROM relations s
                WHERE s.oid <> r.oid AND s.oid IN (
                    SELECT d.refobjid
                    FROM pg_catalog.pg_rewrite w
                    JOIN pg_catalog.pg_depend d ON d.classid = 'pg_catalog.pg_rewrite'::regclass AND d.objid = w.oid
                    WHERE w.ev_class = r.oid AND d.refclassid = 'pg_catalog.pg_class'::regclass
                )
            )
        ) ORDER BY r.nspname, r.relname), '[]')
        FROM relations r
        WHERE r.relkind IN ('v', 'm')
    ),
    'columns', (
        SELECT COALESCE(json_agg(json_build_object(
            'schema', r.nspname,
            'table', r.relname,
            'name', a.attname,
            'ordinal_position', a.attnum,
            'type', ${columnType},
            'nullable', NOT a.attnotnull,
            'default', CASE WHEN COALESCE(row_to_json(a) ->> 'attgenerated', '') = '' THEN pg_get_expr(d.adbin, d.adrelid) END,
            'is_generated', COALESCE(row_to_json(a) ->> 'attgenerated', '') <> '',
            'is_identity', COALESCE(row_to_json(a) ->> 'attidentity', '') <> '',
            'collation', CASE WHEN a.attcollation <> t.typcollation THEN (
                SELECT o.collname FROM pg_catalog.pg_collation o WHERE o.oid = a.attcollation
            ) END,
            'comment', col_description(r.oid, a.attnum)
        ) ORDER BY r.nspname, r.relname, a.attnum), '[]')
        FROM relations r
        JOIN pg_catalog.pg_attribute a ON a.attrelid = r.oid AND a.attnum > 0 AND NOT a.attisdropped${ownColumn}
        JOIN pg_catalog.pg_type t ON t.oid = a.atttypid
        LEFT JOIN pg_catalog.pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum${
            columnJoin
                ? `
        ${columnJoin}`
                : ''
        }
    ),
    'pk_info', (
        SELECT COALESCE(json_agg(json_build_object(
            'schema', r.nspname,
            'table', r.relname,
            'name', k.conname,
            'column', a.attname,
            'position', p.position
        ) ORDER BY r.nspname, r.relname, p.position), '[]')
        FROM relations r
        JOIN pg_catalog.pg_constraint k ON k.conrelid = r.oid AND k.contype = 'p'
        CROSS JOIN LATERAL unnest(k.conkey) WITH ORDINALITY AS p (attnum, position)
        JOIN pg_catalog.pg_attribute a ON a.attrelid = r.oid AND a.attnum = p.attnum${ownColumn}
    ),
    'fk_info', (
        SELECT COALESCE(json_agg(json_build_object(
            'schema', r.nspname,
            'table', r.relname,
            'foreign_key_name', k.conname,
            'column', a.attname,
            'position', p.position,
            'reference_schema', fn.nspname,
            'reference_table', f.relname,
            'reference_column', fa.attname,
            'fk_def', pg_get_constraintdef(k.oid)
        ) ORDER BY r.nspname, r.relname, k.conname, p.position), '[]')
        FROM relations r
        JOIN pg_catalog.pg_constraint k ON k.conrelid = r.oid AND k.contype = 'f'
        JOIN pg_catalog.pg_class f ON f.oid = k.confrelid
        JOIN pg_catalog.pg_namespace fn ON fn.oid = f.relnamespace
        CROSS JOIN LATERAL unnest(k.conkey, k.confkey) WITH ORDINALITY AS p (attnum, refattnum, position)
        JOIN pg_catalog.pg_attribute a ON a.attrelid = r.oid AND a.attnum = p.attnum
        JOIN pg_catalog.pg_attribute fa ON fa.attrelid = f.oid AND fa.attnum = p.refattnum
        WHERE COALESCE(row_to_json(k) ->> 'conparentid', '0') = '0'
    ),
    'indexes', (
        SELECT COALESCE(json_agg(json_build_object(
            'schema', r.nspname,
            'table', r.relname,
            'name', c.relname,
            'column', a.attname,
            'column_position', p.position,
            'unique', i.indisunique,
            'index_type', CASE WHEN u.oid IS NULL THEN ${indexType} END,
            'is_partial', i.indpred IS NOT NULL
        ) ORDER BY r.nspname, r.relname, c.relname, p.position), '[]')
        FROM relations r
        JOIN pg_catalog.pg_index i ON i.indrelid = r.oid AND NOT i.indisprimary
        JOIN pg_catalog.pg_class c ON c.oid = i.indexrelid
        JOIN pg_catalog.pg_am m ON m.oid = c.relam
        LEFT JOIN pg_catalog.pg_constraint u ON u.conindid = c.oid AND u.conrelid = r.oid AND u.contype = 'u'
        CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY AS p (attnum, position)
        LEFT JOIN pg_catalog.pg_attribute a ON a.attrelid = r.oid AND a.attnum = p.attnum AND p.attnum <> 0
        WHERE p.position <= COALESCE((row_to_json(i) ->> 'indnkeyatts')::int, i.indnatts)${
            columns
                ? `
          AND (a.attnum IS NULL OR ${columns})`
                : ''
        }
    ),
    'check_constraints', (
        SELECT COALESCE(json_agg(json_build_object(
            'schema', r.nspname,
            'table', r.relname,
            'expression', pg_get_expr(k.conbin, k.conrelid)
        ) ORDER BY r.nspname, r.relname, k.conname), '[]')
        FROM relations r
        JOIN pg_catalog.pg_constraint k ON k.conrelid = r.oid AND k.contype = 'c'${
            checks
                ? `
        WHERE ${checks}`
                : ''
        }
    ),
    'custom_types', (
        SELECT COALESCE(json_agg(CASE t.typtype
            WHEN 'e' THEN json_build_object(
                'schema', t.nspname,
                'type', t.typname,
                'kind', 'enum',
                'values', (SELECT json_agg(v.enumlabel ORDER BY v.enumsortorder) FROM pg_catalog.pg_enum v WHERE v.enumtypid = t.oid)
            )
            WHEN 'c' THEN json_build_object(
                'schema', t.nspname,
                'type', t.typname,
                'kind', 'composite',
                'fields', (
                    SELECT json_agg(json_build_object('field', a.attname, 'type', format_type(a.atttypid, a.atttypmod)) ORDER BY a.attnum)
                    FROM pg_catalog.pg_attribute a
                    WHERE a.attrelid = t.typrelid AND a.attnum > 0 AND NOT a.attisdropped
                )
            )
            ELSE json_build_object(
                'schema', t.nspname,
                'type', t.typname,
                'kind', 'domain',
                'base_type', format_type(t.typbasetype, t.typtypmod),
                'nullable', NOT t.typnotnull,
                'default', t.typdefault,
                'has_check', EXISTS (SELECT 1 FROM pg_catalog.pg_constraint k WHERE k.contypid = t.oid AND k.contype = 'c')
            )
        END ORDER BY t.nspname, t.typname), '[]')
        FROM types t
    )
)::text, chr(10), '') AS metadata_json_to_import;`;
};
