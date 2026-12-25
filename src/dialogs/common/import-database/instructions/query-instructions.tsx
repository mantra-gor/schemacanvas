import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CodeSnippet } from '@/components/code-snippet/code-snippet';
import type { ImportMetadataScripts } from '@/lib/data/import-metadata/scripts/scripts';
import { minimizeQuery } from '@/lib/data/import-metadata/utils';
import { databaseTypeToLabelMap } from '@/lib/databases';
import {
    DatabaseClient,
    databaseClientToLabelMap,
    databaseEditionToClientsMap,
    databaseTypeToClientsMap,
} from '@/lib/domain/database-clients';
import type { DatabaseEdition } from '@/lib/domain/database-edition';
import {
    databaseEditionToLabelMap,
    databaseTypeToEditionMap,
} from '@/lib/domain/database-edition';
import { DatabaseType } from '@/lib/domain/database-type';
import { Step, Steps } from '../../steps/steps';
import { PillSwitch } from './pill-switch';
import { SsmsHelp } from './ssms-help';

type Note =
    | 'psql_note'
    | 'wrangler_note'
    | 'oracle_note'
    | 'snowflake_note'
    | 'bigquery_note'
    | 'untested_note';

const DATABASE_NOTES: Partial<Record<DatabaseType, Note[]>> = {
    [DatabaseType.ORACLE]: ['oracle_note', 'untested_note'],
    [DatabaseType.SQL_SERVER]: ['untested_note'],
    [DatabaseType.SNOWFLAKE]: ['snowflake_note', 'untested_note'],
    [DatabaseType.BIGQUERY]: ['bigquery_note', 'untested_note'],
};

const CLIENT_NOTES: Record<DatabaseClient, Note> = {
    [DatabaseClient.POSTGRESQL_PSQL]: 'psql_note',
    [DatabaseClient.SQLITE_WRANGLER]: 'wrangler_note',
};

const REGULAR = 'regular';
const DB_CLIENT = 'dbclient';

export interface QueryInstructionsProps {
    databaseType: DatabaseType;
    databaseEdition?: DatabaseEdition;
    setDatabaseEdition: (databaseEdition?: DatabaseEdition) => void;
    isSsmsHelpOpen: boolean;
    setIsSsmsHelpOpen: (isOpen: boolean) => void;
}

export const QueryInstructions: React.FC<QueryInstructionsProps> = ({
    databaseType,
    databaseEdition,
    setDatabaseEdition,
    isSsmsHelpOpen,
    setIsSsmsHelpOpen,
}) => {
    const { t } = useTranslation();
    const [scripts, setScripts] = useState<ImportMetadataScripts>();
    const [chosenClient, setChosenClient] = useState<DatabaseClient>();

    useEffect(() => {
        const loadScripts = async () => {
            const { importMetadataScripts } =
                await import('@/lib/data/import-metadata/scripts/scripts');
            setScripts(importMetadataScripts);
        };
        loadScripts();
    }, []);

    const editions = databaseTypeToEditionMap[databaseType];
    const clients = [
        ...databaseTypeToClientsMap[databaseType],
        ...(databaseEdition
            ? databaseEditionToClientsMap[databaseEdition]
            : []),
    ];
    // The one chosen before may not exist for this edition
    const databaseClient = clients.find((client) => client === chosenClient);

    const query = useMemo(
        () =>
            scripts?.[databaseType]({ databaseEdition, databaseClient }) ?? '',
        [scripts, databaseType, databaseEdition, databaseClient]
    );

    const notes = [
        ...(DATABASE_NOTES[databaseType] ?? []),
        ...(databaseClient ? [CLIENT_NOTES[databaseClient]] : []),
    ];

    const snippet = (
        <CodeSnippet
            className="h-44 flex-none"
            loading={!scripts}
            code={minimizeQuery(query)}
            codeToCopy={query}
            language={databaseClient ? 'shell' : 'sql'}
        />
    );

    const steps = (
        <Steps>
            <Step
                number={1}
                i18nKey="new_diagram_dialog.import_database.step_1"
            >
                {clients.length > 0 ? (
                    <PillSwitch
                        label={t('new_diagram_dialog.import_database.client')}
                        value={databaseClient ?? DB_CLIENT}
                        options={[
                            {
                                value: DB_CLIENT,
                                label: t(
                                    'new_diagram_dialog.import_database.db_client'
                                ),
                            },
                            ...clients.map((client) => ({
                                value: client,
                                label: databaseClientToLabelMap[client],
                            })),
                        ]}
                        onChange={(client) =>
                            setChosenClient(
                                client === DB_CLIENT ? undefined : client
                            )
                        }
                    >
                        {snippet}
                    </PillSwitch>
                ) : (
                    snippet
                )}
                {notes.map((note) => (
                    <p key={note} className="text-xs text-muted-foreground">
                        {t(`new_diagram_dialog.import_database.${note}`, {
                            database: databaseTypeToLabelMap[databaseType],
                        })}
                    </p>
                ))}
                {databaseType === DatabaseType.SQL_SERVER ? (
                    <SsmsHelp
                        isOpen={isSsmsHelpOpen}
                        setIsOpen={setIsSsmsHelpOpen}
                    />
                ) : null}
            </Step>
            <Step
                number={2}
                i18nKey="new_diagram_dialog.import_database.step_2"
            />
        </Steps>
    );

    if (editions.length === 0) return steps;

    return (
        <PillSwitch
            label={t('new_diagram_dialog.import_database.database_edition')}
            isLabelVisible
            value={databaseEdition ?? REGULAR}
            options={[
                {
                    value: REGULAR,
                    label: t(
                        'new_diagram_dialog.import_database.regular_edition'
                    ),
                },
                ...editions.map((edition) => ({
                    value: edition,
                    label: databaseEditionToLabelMap[edition],
                })),
            ]}
            onChange={(edition) =>
                setDatabaseEdition(edition === REGULAR ? undefined : edition)
            }
        >
            {steps}
        </PillSwitch>
    );
};
