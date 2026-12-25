import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ArrowDown,
    ArrowUp,
    FilePlus2,
    FolderOpen,
    Search,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/button/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import { Input } from '@/components/input/input';
import { focusRing } from '@/components/styles';
import {
    Table,
    TableBody,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/table/table';
import { toast } from '@/components/toast/use-toast';
import { useAlert } from '@/context/alert-context/alert-context';
import type { DiagramSummary } from '@/context/storage-context/storage-context';
import { getStorageErrorCode } from '@/context/storage-context/storage-errors';
import { useDiagram } from '@/hooks/use-diagram';
import { useDialog } from '@/hooks/use-dialog';
import { useStorage } from '@/hooks/use-storage';
import { cn } from '@/lib/utils';
import type { BaseDialogProps } from '../common/base-dialog-props';
import {
    largeDialog,
    largeDialogFooter,
    largeDialogHeader,
} from '../common/large-dialog';
import type { DiagramSort, DiagramSortKey } from './diagram-list';
import { getVisibleDiagrams, toggleSort } from './diagram-list';
import { DiagramRow } from './diagram-row';

export interface OpenDiagramDialogProps extends BaseDialogProps {
    canClose?: boolean;
}

const columns: {
    key: DiagramSortKey;
    label: string;
    className: string;
}[] = [
    {
        key: 'name',
        label: 'open_diagram_dialog.table_columns.name',
        className: 'pl-6 max-sm:pl-5',
    },
    {
        key: 'databaseType',
        label: 'open_diagram_dialog.database_column',
        className: 'w-40 max-sm:hidden',
    },
    {
        key: 'tableCount',
        label: 'open_diagram_dialog.table_columns.tables_count',
        className: 'w-24 text-right max-sm:w-20',
    },
    {
        key: 'updatedAt',
        label: 'open_diagram_dialog.table_columns.last_modified',
        className: 'w-44 max-sm:hidden',
    },
];

export const OpenDiagramDialog: React.FC<OpenDiagramDialogProps> = ({
    dialog,
    canClose = true,
}) => {
    const { closeOpenDiagramDialog, openCreateDiagramDialog } = useDialog();
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { showAlert } = useAlert();
    const {
        diagramId: openDiagramId,
        updateDiagramName,
        deleteDiagram: deleteOpenDiagram,
    } = useDiagram();
    const {
        listDiagramSummaries,
        updateDiagram,
        duplicateDiagram,
        deleteDiagram,
    } = useStorage();

    const [diagrams, setDiagrams] = useState<DiagramSummary[]>();
    const [hasLoadError, setHasLoadError] = useState(false);
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState<DiagramSort>({
        key: 'updatedAt',
        descending: true,
    });
    const [selectedId, setSelectedId] = useState<string>();

    const refresh = useCallback(async () => {
        try {
            setDiagrams(await listDiagramSummaries());
            setHasLoadError(false);
        } catch (error) {
            console.error('Listing the diagrams failed', error);
            setHasLoadError(true);
        }
    }, [listDiagramSummaries]);

    useEffect(() => {
        if (dialog.open) {
            setSelectedId(undefined);
            setSearch('');
            refresh();
        }
    }, [dialog.open, refresh]);

    const visibleDiagrams = useMemo(
        () => getVisibleDiagrams(diagrams ?? [], search, sort),
        [diagrams, search, sort]
    );
    const canOpenSelected = visibleDiagrams.some(({ id }) => id === selectedId);

    const openDiagram = useCallback(
        (id: string) => {
            navigate(`/diagrams/${id}`);
            closeOpenDiagramDialog();
        },
        [navigate, closeOpenDiagramDialog]
    );

    const runAction = async (action: () => Promise<void>) => {
        try {
            await action();
        } catch (error) {
            toast({
                title: t('open_diagram_dialog.action_error'),
                description: t(`storage.errors.${getStorageErrorCode(error)}`),
                variant: 'destructive',
            });
        }
        await refresh();
    };

    const rename = (id: string, name: string) =>
        runAction(() =>
            id === openDiagramId
                ? updateDiagramName(name)
                : updateDiagram({ id, attributes: { name } })
        );

    const duplicate = ({ id, name }: DiagramSummary) =>
        runAction(async () => {
            await duplicateDiagram(
                id,
                t('open_diagram_dialog.copy_name', { name })
            );
        });

    const confirmDelete = ({ id, name }: DiagramSummary) =>
        showAlert({
            title: t('open_diagram_dialog.delete_alert.title', { name }),
            description: t('open_diagram_dialog.delete_alert.description'),
            closeLabel: t('open_diagram_dialog.delete_alert.cancel'),
            actionLabel: t('open_diagram_dialog.delete_alert.delete'),
            destructive: true,
            onAction: () =>
                runAction(async () => {
                    if (id !== openDiagramId) {
                        await deleteDiagram(id);
                        return;
                    }
                    await deleteOpenDiagram();
                    if (diagrams?.length === 1) {
                        closeOpenDiagramDialog();
                    }
                    // Opens another diagram, or the create dialog.
                    navigate('/');
                }),
        });

    const message = hasLoadError
        ? t('open_diagram_dialog.load_error')
        : diagrams?.length === 0
          ? t('open_diagram_dialog.empty')
          : diagrams && visibleDiagrams.length === 0
            ? t('open_diagram_dialog.no_results', { search })
            : null;

    return (
        <Dialog
            {...dialog}
            onOpenChange={(open) => {
                if (!open && canClose) {
                    closeOpenDiagramDialog();
                }
            }}
        >
            <DialogContent className={largeDialog} showClose={canClose}>
                <DialogHeader className={largeDialogHeader}>
                    <DialogTitle>{t('open_diagram_dialog.title')}</DialogTitle>
                    <DialogDescription>
                        {t('open_diagram_dialog.description')}
                    </DialogDescription>
                </DialogHeader>
                <div className="relative shrink-0 border-b bg-muted/50 px-6 py-3 max-sm:px-5">
                    <Search className="pointer-events-none absolute top-1/2 left-9 size-4 -translate-y-1/2 text-muted-foreground max-sm:left-8" />
                    <Input
                        type="search"
                        className="pl-9 max-sm:h-10"
                        aria-label={t('open_diagram_dialog.search_placeholder')}
                        placeholder={t(
                            'open_diagram_dialog.search_placeholder'
                        )}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && visibleDiagrams[0]) {
                                e.preventDefault();
                                openDiagram(visibleDiagrams[0].id);
                            }
                        }}
                    />
                </div>
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
                    {/* The last line ends where the footer begins */}
                    <Table className="-mb-px table-fixed">
                        <TableHeader>
                            <TableRow>
                                {columns.map(({ key, label, className }) => {
                                    const isSorted = sort.key === key;
                                    const SortIcon = sort.descending
                                        ? ArrowDown
                                        : ArrowUp;
                                    return (
                                        <TableHead
                                            key={key}
                                            className={className}
                                            aria-sort={
                                                !isSorted
                                                    ? 'none'
                                                    : sort.descending
                                                      ? 'descending'
                                                      : 'ascending'
                                            }
                                        >
                                            <button
                                                type="button"
                                                className={cn(
                                                    'inline-flex h-6 max-w-full items-center gap-1 rounded-sm uppercase transition-colors hover:text-foreground max-sm:h-10',
                                                    isSorted &&
                                                        'text-foreground',
                                                    focusRing
                                                )}
                                                onClick={() =>
                                                    setSort(
                                                        toggleSort(sort, key)
                                                    )
                                                }
                                            >
                                                <span className="truncate">
                                                    {t(label)}
                                                </span>
                                                {isSorted ? (
                                                    <SortIcon className="size-3 shrink-0" />
                                                ) : null}
                                            </button>
                                        </TableHead>
                                    );
                                })}
                                <TableHead className="w-14" />
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {visibleDiagrams.map((diagram) => (
                                <DiagramRow
                                    key={diagram.id}
                                    diagram={diagram}
                                    isCurrent={diagram.id === openDiagramId}
                                    isSelected={diagram.id === selectedId}
                                    onSelect={() => setSelectedId(diagram.id)}
                                    onOpen={() => openDiagram(diagram.id)}
                                    onRename={(name) =>
                                        rename(diagram.id, name)
                                    }
                                    onDuplicate={() => duplicate(diagram)}
                                    onDelete={() => confirmDelete(diagram)}
                                />
                            ))}
                        </TableBody>
                    </Table>
                    {message ? (
                        <p
                            role="status"
                            className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm wrap-anywhere text-muted-foreground"
                        >
                            {search ? (
                                <Search className="size-6" />
                            ) : (
                                <FolderOpen className="size-6" />
                            )}
                            {message}
                        </p>
                    ) : null}
                </div>
                <DialogFooter className={largeDialogFooter}>
                    <Button
                        type="button"
                        variant="outline"
                        className="mr-auto"
                        onClick={() => {
                            closeOpenDiagramDialog();
                            openCreateDiagramDialog();
                        }}
                    >
                        <FilePlus2 />
                        {t('open_diagram_dialog.new_database')}
                    </Button>
                    {canClose ? (
                        <DialogClose asChild>
                            <Button type="button" variant="ghost">
                                {t('open_diagram_dialog.cancel')}
                            </Button>
                        </DialogClose>
                    ) : null}
                    <Button
                        type="button"
                        disabled={!canOpenSelected}
                        onClick={() => openDiagram(selectedId ?? '')}
                    >
                        {t('open_diagram_dialog.open')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
