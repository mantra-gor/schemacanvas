import { DatabaseType } from '@/lib/domain/database-type';

/**
 * How much a pattern says about a database: 3 when no other one here takes
 * it, 2 when others do so too but rarely, 1 when it is only a hint.
 */
type Sign = [weight: 1 | 2 | 3, pattern: RegExp];

/**
 * What to look for in the text that codeOf() returns, where literals are ''
 * and quoted names are "x", `x` or [x]. Standard SQL is no sign of anything.
 * Of two databases with the same score the first one here is taken.
 */
const SIGNS: [DatabaseType, Sign[]][] = [
    [
        DatabaseType.MYSQL,
        [
            [3, /\bENGINE\s*=\s*(InnoDB|MyISAM|ARCHIVE|NDB(CLUSTER)?)\b/i],
            [3, /\bAUTO_INCREMENT\b/i],
            [3, /\/\*!\d{5}/],
            [3, /(^|\n)[^\S\n]*DELIMITER\b/i],
            [3, /\bMEDIUMINT\b|\b(TINY|MEDIUM|LONG)(TEXT|BLOB)\b/i],
            [3, /\bON UPDATE (CURRENT_TIMESTAMP|NOW)\b/i],
            [3, /\bSET (NEW\.|SQL_MODE|FOREIGN_KEY_CHECKS)/i],
            // CREATE TYPE ... AS ENUM ('a') is PostgreSQL
            [3, /\b(?!AS\s)\w+`?\s+ENUM\s*\(\s*''/i],
            [2, /\bUNSIGNED\b/i],
            [2, /\b(CHARSET|CHARACTER SET)\b/i],
            // KEY name (column), but not a column: key varchar(20)
            [
                2,
                /[,(]\s*((UNIQUE|FULLTEXT|SPATIAL)\s+)?KEY\s+`?\w+`?\s*\(\s*[`a-z_]/i,
            ],
            [2, /\b(MODIFY|CHANGE) COLUMN\b/i],
            [1, /`x`/],
        ],
    ],
    [
        DatabaseType.SQL_SERVER,
        [
            [3, /\[x\]\s*\.?\s*\[x\]/],
            [3, /\bdbo\./i],
            [3, /(^|\n)[^\S\n]*GO[^\S\n]*(\n|$)/i],
            [3, /\b(UNIQUEIDENTIFIER|DATETIME2|DATETIMEOFFSET|ROWVERSION)\b/i],
            [3, /\bN?(VARCHAR|VARBINARY)\s*\(\s*MAX\s*\)/i],
            [3, /\b(NON)?CLUSTERED\b/i],
            [3, /\bSET (ANSI_NULLS|QUOTED_IDENTIFIER|IDENTITY_INSERT)\b/i],
            [3, /\bEXEC(UTE)?\s+(sys\.)?sp_\w+/i],
            [3, /\bNEWID\s*\(/i],
            [2, /\bIDENTITY\s*\(\s*\d+\s*,\s*\d+\s*\)/i],
            [2, /\bNVARCHAR\b/i],
            [2, /\bGETDATE\s*\(/i],
            [2, /\b(TABLE|INDEX|KEY)\s*\(?\s*\[x\]/i],
        ],
    ],
    [
        DatabaseType.SQLITE,
        [
            [3, /\bPRAGMA\s+(?!AUTONOMOUS_|EXCEPTION_INIT|INLINE|UDF)\w+/i],
            [3, /\bWITHOUT ROWID\b|\)\s*STRICT\b/i],
            [3, /\bCOLLATE\s+(NOCASE|RTRIM)\b/i],
            [3, /\bCREATE VIRTUAL TABLE\b|\bsqlite_\w+/i],
            // Others want FOR EACH ROW or AS before the body
            [2, /\bTRIGGER\b((?!\bFOR EACH\b|\bAS\b)[^;]){1,300}?\bBEGIN\b/i],
            [2, /\bAUTOINCREMENT\b(?!\s*(START|\())/i],
            [2, /\b(DATETIME|STRFTIME|JULIANDAY|UNIXEPOCH)\s*\(\s*''/i],
        ],
    ],
    [
        DatabaseType.SNOWFLAKE,
        [
            [3, /\bTIMESTAMP_(NTZ|LTZ|TZ)\b/i],
            [3, /\bVARIANT\b/i],
            [3, /\bTRANSIENT (TABLE|SCHEMA|DATABASE)\b|\bSECURE VIEW\b/i],
            [3, /\bAUTOINCREMENT\s*(START\b|\()/i],
            [3, /\bCLUSTER BY\s*\(/i],
            [3, /\bVARCHAR\s*\(\s*16777216\s*\)/i],
            [2, /\bNUMBER\s*\(\s*38\s*,\s*0\s*\)/i],
        ],
    ],
    [
        DatabaseType.ORACLE,
        [
            [3, /\bN?VARCHAR2\b/i],
            [3, /\b(BINARY_(FLOAT|DOUBLE)|BFILE|UROWID|XMLTYPE|NCLOB)\b/i],
            [3, /\bSYS(TIMESTAMP|_GUID)\b|\bSYSDATE\b(?!\s*\()/i],
            [3, /\(\s*\d+\s+(BYTE|CHAR)\s*\)/i],
            [3, /\bRAW\s*\(\s*\d+\s*\)/i],
            [3, /\b(PCTFREE|INITRANS|SEGMENT CREATION|EDITIONABLE)\b/i],
            [3, /:(NEW|OLD)\./i],
            [2, /\w"?\s+NUMBER\s*[(,)]/i],
            [2, /\w"?\s+NUMBER\s+(NOT|PRIMARY|DEFAULT|GENERATED|UNIQUE)\b/i],
            [2, /\bCLOB\b/i],
            [2, /\.NEXTVAL\b|\bFROM DUAL\b/i],
            [2, /\bENABLE\s*[;,)]/i],
            [1, /\bTABLESPACE\b/i],
        ],
    ],
    [
        DatabaseType.CLICKHOUSE,
        [
            [3, /\bENGINE\s*=\s*\w*MergeTree\b/i],
            [3, /\b(LowCardinality|Nullable|FixedString)\s*\(/],
            // Case matters: int8 is PostgreSQL and INT64 is BigQuery
            [3, /\bU?Int(8|16|32|64|128|256)\b/],
            [3, /\bDateTime64\b|\bFloat(32|64)\b/],
            [3, /\bORDER BY tuple\s*\(\s*\)/i],
            [2, /\bON CLUSTER\b|\bCODEC\s*\(/i],
        ],
    ],
    [
        DatabaseType.BIGQUERY,
        [
            // One pair of backticks around a whole path
            [3, /`x(\.x)+`/],
            [3, /\b(INT64|int64|FLOAT64|float64|BIGNUMERIC|bignumeric)\b/],
            [3, /\b(ARRAY|STRUCT)\s*</i],
            [3, /\bOPTIONS\s*\(\s*\w+\s*=/i],
        ],
    ],
    // Last, because others take SERIAL and :: as well
    [
        DatabaseType.POSTGRESQL,
        [
            [3, /\b(JSONB|BYTEA|TSVECTOR|CITEXT)\b/i],
            [3, /\w\s*\[\]/],
            [3, /\bAS ENUM\s*\(/i],
            [3, /\b(CREATE EXTENSION|PARTITION OF|OWNER TO|TABLE ONLY)\b/i],
            [3, /\bCONCURRENTLY\b|\bPLPGSQL\b|\bEXECUTE FUNCTION\b/i],
            [3, /\bUSING (gin|gist|brin|spgist)\b/i],
            [3, /\bSET (search_path|client_encoding|statement_timeout)\b/i],
            [2, /::/],
            [2, /\b(SMALL|BIG)?SERIAL\b/i],
            [2, /\bTIMESTAMPTZ\b|\bGEN_RANDOM_UUID\s*\(/i],
            [2, /\bNEXTVAL\s*\(\s*''/i],
            [2, /\$body\$/],
        ],
    ],
];

/**
 * These understand all that another database does, so only what no other one
 * has can tell them apart from it.
 */
const DERIVATIVES: [DatabaseType, from: DatabaseType, RegExp][] = [
    [
        DatabaseType.MARIADB,
        DatabaseType.MYSQL,
        // The server itself writes current_timestamp() like this
        /\/\*M!|_uca1400_|\bENGINE\s*=\s*Aria\b|\bPAGE_CHECKSUM\b|\bON UPDATE current_timestamp\(|\bCHECK \(json_valid\(/,
    ],
    [
        DatabaseType.COCKROACHDB,
        DatabaseType.POSTGRESQL,
        /\bunique_rowid\s*\(|:::|\bcrdb_\w+|\bINVERTED INDEX\b|\)\s*STORING\s*\(|\bLOCALITY (REGIONAL|GLOBAL)\b|\bFAMILY ("x"|\w+) \(/i,
    ],
];

/** Text in quotes; none of the parts can fail, however long the text is */
const quotedBy = (quote: string): string =>
    // Some databases escape a quote with a backslash. For others it is just
    // a character, so it does not hide a quote that looks like the last one.
    `${quote}(?:[^${quote}\\\\]+|${quote}${quote}|\\\\[^${quote}]|\\\\${quote}(?![\\s,);]|$))*\\\\?(?:${quote}|$)`;

const NOISE = [
    // The rows of a PostgreSQL dump
    '\\bFROM\\s+stdin\\b[^;\\n]*;[\\s\\S]*?(?:\\n\\\\\\.|$)',
    '--[^\\n]*',
    // Snowflake
    '//[^\\n]*',
    '(?:^|\\n)[^\\S\\n]*#[^\\n]*',
    // MySQL runs what is in /*! ... */
    '/\\*(?!M?!)[\\s\\S]*?(?:\\*/|$)',
    quotedBy("'"),
    quotedBy('"'),
    quotedBy('`'),
    // A name has at most 128 characters
    '\\[[a-z_][^[\\]\\n]{0,127}\\]',
];
const DOLLAR_QUOTES = '(\\$\\w*\\$)[\\s\\S]*?(?:\\1|$)';

/** The script without its comments, and with nothing in its quotes */
const codeOf = (sql: string): string => {
    // MySQL scripts often use $$ to end a stored program
    const hasDelimiters = /(^|\n)[^\S\n]*DELIMITER\b/i.test(sql);
    const noise = hasDelimiters ? NOISE : [...NOISE, DOLLAR_QUOTES];

    return sql.replace(new RegExp(noise.join('|'), 'gi'), (text) => {
        switch (text[0]) {
            case "'":
                return "''";
            case '"':
                return '"x"';
            case '`':
                // The dots tell a path from a name
                return `\`${text.slice(1, -1).replace(/[^.]+/g, 'x')}\``;
            case '[':
                return '[x]';
            case '$':
                return '$body$';
            case 'f':
            case 'F':
                return 'FROM stdin;';
            default:
                return text.startsWith('\n') ? '\n' : ' ';
        }
    });
};

/**
 * The database a script is written for, judged by what only that one or few
 * others understand. Null when the script would run on any of them.
 */
export const detectDatabaseType = (sqlContent: string): DatabaseType | null => {
    const code = codeOf(sqlContent);
    let best: DatabaseType | null = null;
    let highest = 0;
    SIGNS.forEach(([databaseType, signs]) => {
        const score = signs.reduce(
            (sum, [weight, pattern]) =>
                pattern.test(code) ? sum + weight : sum,
            0
        );
        if (score > highest) {
            best = databaseType;
            highest = score;
        }
    });

    const derivative = DERIVATIVES.find(
        ([, from, pattern]) =>
            (best === null || best === from) && pattern.test(code)
    );
    return derivative?.[0] ?? best;
};
