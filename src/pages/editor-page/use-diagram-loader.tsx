import { toast } from '@/components/toast/use-toast';
import { useDiagramSync } from '@/context/diagram-context/use-diagram-sync';
import { getStorageErrorCode } from '@/context/storage-context/storage-errors';
import { useDiagram } from '@/hooks/use-diagram';
import { useConfig } from '@/hooks/use-config';
import { useDialog } from '@/hooks/use-dialog';
import { useFullScreenLoader } from '@/hooks/use-full-screen-spinner';
import { useStorage } from '@/hooks/use-storage';
import type { Diagram } from '@/lib/domain/diagram';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

/**
 * Opens the diagram in the URL. Without one, opens the last used diagram, else
 * the most recently changed, else the create dialog.
 */
export const useDiagramLoader = () => {
    const [initialDiagram, setInitialDiagram] = useState<Diagram | undefined>();
    const { diagramId } = useParams<{ diagramId: string }>();
    const { config, updateConfig } = useConfig();
    const { loadDiagram, currentDiagram } = useDiagram();
    const { showLoader, hideLoader } = useFullScreenLoader();
    const { openCreateDiagramDialog } = useDialog();
    const navigate = useNavigate();
    const { listDiagramSummaries } = useStorage();
    const { t } = useTranslation();

    useDiagramSync();

    const loadingRef = useRef<string | undefined>(undefined);

    useEffect(() => {
        const target = diagramId ?? '';
        if (!config || loadingRef.current === target) {
            return;
        }
        loadingRef.current = target;

        if (diagramId && currentDiagram.id === diagramId) {
            return;
        }

        const isStale = () => loadingRef.current !== target;

        const openFromUrl = async (id: string) => {
            setInitialDiagram(undefined);
            showLoader();
            try {
                const diagram = await loadDiagram(id);
                if (isStale()) {
                    return;
                }
                if (!diagram) {
                    toast({
                        title: t('storage.not_found.title'),
                        description: t('storage.not_found.description'),
                        variant: 'destructive',
                    });
                    navigate('/', { replace: true });
                    return;
                }
                setInitialDiagram(diagram);
                void updateConfig({ config: { defaultDiagramId: id } });
            } finally {
                hideLoader();
            }
        };

        const openDefault = async () => {
            const diagrams = await listDiagramSummaries();
            if (isStale()) {
                return;
            }
            const next =
                diagrams.find(({ id }) => id === config.defaultDiagramId) ??
                diagrams[0];
            if (next) {
                navigate(`/diagrams/${next.id}`, { replace: true });
            } else {
                openCreateDiagramDialog();
            }
        };

        (diagramId ? openFromUrl(diagramId) : openDefault()).catch((error) => {
            console.error('Opening the diagram failed', error);
            toast({
                title: t('storage.open_failed'),
                description: t(`storage.errors.${getStorageErrorCode(error)}`),
                variant: 'destructive',
            });
        });
    }, [
        diagramId,
        config,
        currentDiagram.id,
        loadDiagram,
        updateConfig,
        listDiagramSummaries,
        openCreateDiagramDialog,
        navigate,
        showLoader,
        hideLoader,
        t,
    ]);

    return { initialDiagram };
};
