import React, { useEffect, useId, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
    Check,
    CircleAlert,
    CodeXml,
    FileCode2,
    Layers,
    Loader2,
    Triangle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { DatabaseIcon } from '@/components/database-icon/database-icon';
import { Input } from '@/components/input/input';
import { Spinner } from '@/components/spinner/spinner';
import { focusRing } from '@/components/styles';
import { databaseTypeToLabelMap } from '@/lib/databases';
import { projectApi } from '@/lib/project-import/project-api';
import type {
    ProjectFileKind,
    ProjectSchema,
    ProjectSources,
} from '@/lib/project-import/project-source';
import { cn } from '@/lib/utils';

const TEXTS = 'new_diagram_dialog.import_database.project';

const FILE_ICONS: Record<ProjectFileKind, LucideIcon> = {
    prisma: Triangle,
    migrations: Layers,
    sql: FileCode2,
    dbml: CodeXml,
};

const messageOf = (error: unknown): string =>
    error instanceof Error ? error.message : String(error);

const Problem: React.FC<React.PropsWithChildren> = ({ children }) => (
    <p
        role="alert"
        className="flex gap-2 rounded-md bg-danger/10 px-3 py-2 text-[13px] text-danger"
    >
        <CircleAlert className="mt-0.5 size-4 shrink-0" />
        <span className="min-w-0 wrap-anywhere">{children}</span>
    </p>
);

interface SourceProps {
    icon: React.ReactNode;
    /** A path or an address */
    name: string;
    detail: string;
    /** What to know before choosing it */
    hint?: string;
    isRecommended?: boolean;
    isOpen: boolean;
    isOpening: boolean;
    isDisabled: boolean;
    onOpen: () => void;
}

const Source: React.FC<SourceProps> = ({
    icon,
    name,
    detail,
    hint,
    isRecommended,
    isOpen,
    isOpening,
    isDisabled,
    onOpen,
}) => {
    const { t } = useTranslation();
    return (
        <li>
            <button
                type="button"
                aria-pressed={isOpen}
                aria-busy={isOpening}
                disabled={isDisabled}
                onClick={onOpen}
                className={cn(
                    'flex w-full items-center gap-3 rounded-lg border bg-card px-3 py-2 text-left transition-colors not-disabled:hover:border-ring aria-pressed:border-ring aria-pressed:bg-selected aria-pressed:text-selected-foreground',
                    focusRing
                )}
            >
                {icon}
                <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium wrap-anywhere">
                        {name}
                    </span>
                    <span className="block text-xs wrap-anywhere text-muted-foreground">
                        {detail}
                    </span>
                    {hint ? (
                        <span className="mt-1 block text-xs wrap-anywhere">
                            {hint}
                        </span>
                    ) : null}
                </span>
                {isRecommended ? (
                    <span className="shrink-0 rounded-sm border border-ring bg-selected px-1.5 py-0.5 text-2xs font-medium text-selected-foreground">
                        {t(`${TEXTS}.recommended`)}
                    </span>
                ) : null}
                {isOpening ? (
                    <Loader2 className="size-4 shrink-0 animate-spin" />
                ) : isOpen ? (
                    <Check className="size-4 shrink-0" />
                ) : null}
            </button>
        </li>
    );
};

const Group: React.FC<React.PropsWithChildren<{ title: string }>> = ({
    title,
    children,
}) => {
    const id = useId();
    return (
        <section aria-labelledby={id}>
            <h4
                id={id}
                className="mb-1.5 text-2xs font-medium tracking-wide text-muted-foreground uppercase"
            >
                {title}
            </h4>
            {children}
        </section>
    );
};

export interface ProjectInstructionsProps {
    onOpen: (schema: ProjectSchema) => void;
}

/** The schemas that the user's project already has, to choose one of them. */
export const ProjectInstructions: React.FC<ProjectInstructionsProps> = ({
    onOpen,
}) => {
    const { t } = useTranslation();
    const addressId = useId();
    const [sources, setSources] = useState<ProjectSources>();
    const [listError, setListError] = useState<string>();
    const [address, setAddress] = useState('');
    /** The id of a source, or the address that was typed in */
    const [opening, setOpening] = useState<string>();
    const [opened, setOpened] = useState<string>();
    const [problem, setProblem] = useState<{ about: string; text: string }>();

    useEffect(() => {
        let isCurrent = true;
        projectApi.list().then(
            (sources) => isCurrent && setSources(sources),
            (error) => isCurrent && setListError(messageOf(error))
        );
        return () => {
            isCurrent = false;
        };
    }, []);

    const open = async (
        key: string,
        source: Parameters<typeof projectApi.read>[0]
    ) => {
        setProblem(undefined);
        setOpening(key);
        try {
            onOpen(await projectApi.read(source));
            setOpened(key);
        } catch (error) {
            setProblem({ about: key, text: messageOf(error) });
        } finally {
            setOpening(undefined);
        }
    };

    if (listError) return <Problem>{listError}</Problem>;
    if (!sources) return <Spinner size="small" />;

    const { files, databases, isComplete } = sources;
    const stateOf = (id: string) => ({
        isOpen: opened === id,
        isOpening: opening === id,
        isDisabled: opening !== undefined,
        onOpen: () => open(id, { id }),
    });
    const problemWith = (ids: string[]) =>
        problem && ids.includes(problem.about) ? (
            <div className="mt-2">
                <Problem>{problem.text}</Problem>
            </div>
        ) : null;

    return (
        <div className="flex flex-col gap-5 text-sm">
            <Group title={t(`${TEXTS}.files`)}>
                {files.length > 0 ? (
                    <ul className="flex flex-col gap-1.5">
                        {files.map(
                            ({ id, kind, path, fileCount, madeFrom }) => {
                                const Icon = FILE_ICONS[kind];
                                return (
                                    <Source
                                        key={id}
                                        icon={
                                            <Icon className="size-4.5 shrink-0 opacity-70" />
                                        }
                                        name={path}
                                        detail={t(`${TEXTS}.kinds.${kind}`, {
                                            count: fileCount,
                                        })}
                                        hint={
                                            madeFrom &&
                                            t(`${TEXTS}.same_tables`, {
                                                path: madeFrom,
                                            })
                                        }
                                        isRecommended={files.some(
                                            (other) => other.madeFrom === path
                                        )}
                                        {...stateOf(id)}
                                    />
                                );
                            }
                        )}
                    </ul>
                ) : (
                    <p className="text-[13px] text-muted-foreground">
                        {t(`${TEXTS}.no_files`)}
                    </p>
                )}
                {problemWith(files.map(({ id }) => id))}
                {isComplete ? null : (
                    <p className="mt-2 text-xs text-muted-foreground">
                        {t(`${TEXTS}.not_complete`)}
                    </p>
                )}
            </Group>
            <Group title={t(`${TEXTS}.databases`)}>
                <p className="mb-2 text-[13px] text-muted-foreground">
                    {t(`${TEXTS}.databases_hint`)}
                </p>
                {databases.length > 0 ? (
                    <ul className="flex flex-col gap-1.5">
                        {databases.map(
                            ({ id, databaseType, address, origin }) => (
                                <Source
                                    key={id}
                                    icon={
                                        <DatabaseIcon
                                            databaseType={databaseType}
                                        />
                                    }
                                    name={address}
                                    detail={[
                                        databaseTypeToLabelMap[databaseType],
                                        origin,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    {...stateOf(id)}
                                />
                            )
                        )}
                    </ul>
                ) : null}
                {problemWith(databases.map(({ id }) => id))}
                <form
                    className="mt-3"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (address.trim()) open(address, { address });
                    }}
                >
                    <label
                        htmlFor={addressId}
                        className="mb-1.5 block text-[13px] font-medium"
                    >
                        {t(`${TEXTS}.address`)}
                    </label>
                    <div className="flex gap-2">
                        <Input
                            id={addressId}
                            value={address}
                            onChange={(event) => setAddress(event.target.value)}
                            placeholder="mysql://user:password@localhost:3306/my_db"
                            autoComplete="off"
                            spellCheck={false}
                            className="min-w-0 flex-1 bg-card"
                        />
                        <Button
                            type="submit"
                            variant="outline"
                            disabled={!address.trim() || opening !== undefined}
                        >
                            {opening === address ? (
                                <Loader2 className="animate-spin" />
                            ) : null}
                            {t(`${TEXTS}.read`)}
                        </Button>
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                        {t(`${TEXTS}.address_hint`)}
                    </p>
                    {problemWith([address])}
                </form>
            </Group>
        </div>
    );
};
