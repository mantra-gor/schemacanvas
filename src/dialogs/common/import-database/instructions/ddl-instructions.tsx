import React from 'react';
import { databaseTypeToLabelMap } from '@/lib/databases';
import { DatabaseType } from '@/lib/domain/database-type';
import { Step, Steps, StepText } from '../../steps/steps';
import { StepCode } from './step-code';

interface DDLStep {
    /** In import_database.ddl_steps of the texts */
    text: string;
    /** The program to install */
    tool?: string;
    /** Each line works when it is pasted, once the names are the right ones */
    code?: string;
}

const COCKROACHDB_QUERY =
    'SELECT string_agg(create_statement, chr(10)) FROM (SELECT create_statement FROM [SHOW CREATE ALL TYPES] UNION ALL SELECT create_statement FROM [SHOW CREATE ALL TABLES]) AS s;';

const DDL_STEPS: Record<DatabaseType, DDLStep[]> = {
    [DatabaseType.GENERIC]: [{ text: 'generic' }],
    [DatabaseType.MYSQL]: [
        { text: 'install', tool: 'mysqldump' },
        {
            text: 'run_command',
            code: 'mysqldump -h localhost -P 3306 -u root -p --no-data my_db > schema_export.sql',
        },
        { text: 'open_file' },
    ],
    [DatabaseType.POSTGRESQL]: [
        { text: 'install', tool: 'pg_dump' },
        {
            text: 'run_command',
            code: 'pg_dump -h localhost -p 5432 -U postgres -d my_db --schema-only -E UTF-8 -f schema_export.sql',
        },
        { text: 'open_file' },
    ],
    [DatabaseType.SQLITE]: [
        { text: 'install_sqlite' },
        {
            text: 'run_sqlite',
            code: 'sqlite3 my_db.db .schema > schema_export.sql',
        },
        { text: 'open_file' },
    ],
    [DatabaseType.SQL_SERVER]: [
        { text: 'connect_ssms' },
        { text: 'open_ssms_scripts' },
        { text: 'select_ssms_objects' },
        { text: 'set_ssms_options' },
        { text: 'paste_script' },
    ],
    [DatabaseType.CLICKHOUSE]: [
        {
            text: 'run_clickhouse',
            code: `clickhouse-client --host localhost --query "SELECT create_table_query || ';' FROM system.tables WHERE database = 'default' AND name NOT LIKE '.inner%'" --format TSVRaw > schema_export.sql`,
        },
        { text: 'open_file' },
    ],
    [DatabaseType.COCKROACHDB]: [
        { text: 'query_cockroachdb', code: COCKROACHDB_QUERY },
        {
            text: 'run_cockroachdb',
            code: `cockroach sql --url "postgresql://root@localhost:26257/my_db" --format=raw -e "${COCKROACHDB_QUERY}" > schema_export.sql`,
        },
        { text: 'open_file' },
    ],
    [DatabaseType.MARIADB]: [
        { text: 'install_mariadb' },
        {
            text: 'run_command',
            code: 'mariadb-dump -h localhost -P 3306 -u root -p --no-data my_db > schema_export.sql',
        },
        { text: 'open_file' },
    ],
    [DatabaseType.ORACLE]: [
        { text: 'connect_oracle' },
        {
            text: 'run_oracle',
            code: `SET LONG 1000000 LONGCHUNKSIZE 32767 LINESIZE 32767 PAGESIZE 0 FEEDBACK OFF
EXEC DBMS_METADATA.SET_TRANSFORM_PARAM(DBMS_METADATA.SESSION_TRANSFORM, 'SQLTERMINATOR', TRUE);
SELECT DBMS_METADATA.GET_DDL(object_type, object_name) FROM user_objects WHERE object_type IN ('TABLE', 'VIEW');`,
        },
        { text: 'paste_statements' },
    ],
    [DatabaseType.SNOWFLAKE]: [
        {
            text: 'query_snowflake',
            code: `SELECT GET_DDL('SCHEMA', 'MY_DB.PUBLIC', TRUE);`,
        },
        { text: 'paste_value' },
    ],
    [DatabaseType.BIGQUERY]: [
        {
            text: 'query_bigquery',
            code: "SELECT STRING_AGG(ddl, '\\n' ORDER BY table_name) FROM `my-project.shop`.INFORMATION_SCHEMA.TABLES;",
        },
        { text: 'paste_value' },
    ],
};

export interface DDLInstructionsProps {
    databaseType: DatabaseType;
}

export const DDLInstructions: React.FC<DDLInstructionsProps> = ({
    databaseType,
}) => {
    const steps = DDL_STEPS[databaseType].map(({ text, tool, code }) => ({
        i18nKey: `new_diagram_dialog.import_database.ddl_steps.${text}`,
        values: tool
            ? { tool, database: databaseTypeToLabelMap[databaseType] }
            : undefined,
        code,
    }));

    if (steps.length === 1) {
        return (
            <p className="text-sm">
                <StepText i18nKey={steps[0].i18nKey} />
            </p>
        );
    }

    return (
        <Steps>
            {steps.map(({ code, ...text }, index) => (
                <Step
                    // Another database has other steps, with other editors
                    key={`${databaseType}-${index}`}
                    number={index + 1}
                    {...text}
                >
                    {code ? <StepCode code={code} /> : null}
                </Step>
            ))}
        </Steps>
    );
};
