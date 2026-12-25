import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/components/toast/use-toast';
import { useDiagram } from '@/hooks/use-diagram';
import { useStorage } from '@/hooks/use-storage';
import { useAlert } from '../alert-context/alert-context';
import { onDiagramMessage } from '../storage-context/diagram-channel';
import { completeDiagram } from '../storage-context/storage-context';

const RELOAD_DELAY_MS = 100;
const NOTICE_INTERVAL_MS = 60_000;

/**
 * Keeps the open diagram in step with edits made to it in other tabs and with
 * changes to its file, for example by Git.
 * Reading from storage includes this tab's unsaved changes, so reloading does
 * not lose them.
 */
export const useDiagramSync = () => {
    const { currentDiagram, readonly, loadDiagramFromData } = useDiagram();
    const { getDiagram, addDiagram, deleteDiagram } = useStorage();
    const { showAlert } = useAlert();
    const { t } = useTranslation();
    const navigate = useNavigate();

    const stateRef = useRef({ currentDiagram, readonly });
    stateRef.current = { currentDiagram, readonly };
    const lastNoticeRef = useRef(-Infinity);
    // Changes of another tab that arrived during the preview of a DBML edit
    const isBehindRef = useRef(false);

    const handleDeleted = useCallback(
        (id: string) => {
            showAlert({
                title: t('storage.deleted_elsewhere.title'),
                description: t('storage.deleted_elsewhere.description'),
                actionLabel: t('storage.deleted_elsewhere.restore'),
                closeLabel: t('storage.deleted_elsewhere.close'),
                onAction: () => {
                    // The provider already reports a failure to the user.
                    addDiagram({
                        diagram: stateRef.current.currentDiagram,
                    }).catch(() => undefined);
                },
                onClose: () => {
                    // Also forgets edits that can no longer be saved.
                    deleteDiagram(id).catch(() => undefined);
                    navigate('/');
                },
            });
        },
        [showAlert, t, addDiagram, deleteDiagram, navigate]
    );

    const sync = useCallback(
        async ({ onlyIfNewer }: { onlyIfNewer: boolean }) => {
            const { currentDiagram: open } = stateRef.current;
            if (!open.id) {
                return;
            }
            if (stateRef.current.readonly) {
                isBehindRef.current ||= !onlyIfNewer;
                return;
            }

            const stored = await getDiagram(open.id, completeDiagram);
            const { currentDiagram: current } = stateRef.current;
            if (current.id !== open.id) {
                return;
            }
            if (stateRef.current.readonly) {
                isBehindRef.current ||= !onlyIfNewer;
                return;
            }

            if (!stored) {
                handleDeleted(open.id);
                return;
            }

            if (
                onlyIfNewer &&
                stored.updatedAt.getTime() <= current.updatedAt.getTime()
            ) {
                return;
            }

            loadDiagramFromData(stored);

            if (Date.now() - lastNoticeRef.current > NOTICE_INTERVAL_MS) {
                lastNoticeRef.current = Date.now();
                toast({ title: t('storage.updated_elsewhere') });
            }
        },
        [getDiagram, handleDeleted, loadDiagramFromData, t]
    );

    const run = useCallback(
        (options: { onlyIfNewer: boolean }) =>
            sync(options).catch((error) =>
                console.error('Reading changes of another tab failed', error)
            ),
        [sync]
    );

    useEffect(() => {
        if (!readonly && isBehindRef.current) {
            isBehindRef.current = false;
            void run({ onlyIfNewer: false });
        }
    }, [readonly, run]);

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const unsubscribe = onDiagramMessage(({ diagramId }) => {
            if (diagramId === stateRef.current.currentDiagram.id) {
                clearTimeout(timer);
                timer = setTimeout(
                    () => run({ onlyIfNewer: false }),
                    RELOAD_DELAY_MS
                );
            }
        });

        // Covers browsers without BroadcastChannel and tabs that were frozen.
        const handleVisible = () => {
            if (document.visibilityState === 'visible') {
                run({ onlyIfNewer: true });
            }
        };
        document.addEventListener('visibilitychange', handleVisible);
        // Coming back from an editor or a terminal, where the file may have
        // been changed, while the page stayed visible beside it.
        window.addEventListener('focus', handleVisible);

        return () => {
            clearTimeout(timer);
            unsubscribe();
            document.removeEventListener('visibilitychange', handleVisible);
            window.removeEventListener('focus', handleVisible);
        };
    }, [run]);
};
