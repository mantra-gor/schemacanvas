import React, { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from '@/components/toast/use-toast';
import { flushDebounced } from '@/hooks/use-debounce-v2';
import type { StorageContext } from './storage-context';
import { storageContext } from './storage-context';
import { createDiagramStorage } from './diagram-storage';
import { saveStatusStore } from './save-status-store';
import type { StorageErrorCode } from './storage-errors';
import { getStorageErrorCode } from './storage-errors';

let sharedStorage: StorageContext | undefined;

export const StorageProvider: React.FC<
    React.PropsWithChildren<{ storage?: StorageContext }>
> = ({ children, storage: storageProp }) => {
    const { t } = useTranslation();
    const storage = storageProp ?? (sharedStorage ??= createDiagramStorage());

    const showError = useCallback(
        (title: string, code: StorageErrorCode) =>
            toast({
                title,
                description: t(`storage.errors.${code}`),
                variant: 'destructive',
            }),
        [t]
    );

    useEffect(() => {
        let lastErrorCode: StorageErrorCode | null = null;
        let message: ReturnType<typeof toast> | undefined;

        return saveStatusStore.subscribe(() => {
            const { errorCode } = saveStatusStore.getSnapshot();
            // Retries that keep failing must not repeat the message.
            if (errorCode && errorCode !== lastErrorCode) {
                message = showError(t('storage.save_failed'), errorCode);
            } else if (!errorCode) {
                message?.dismiss();
                message = undefined;
            }
            lastErrorCode = errorCode;
        });
    }, [showError, t]);

    useEffect(() => {
        const warnBeforeLosingChanges = (event: BeforeUnloadEvent) => {
            flushDebounced();
            if (saveStatusStore.getSnapshot().status !== 'saved') {
                event.preventDefault();
            }
        };
        window.addEventListener('beforeunload', warnBeforeLosingChanges);
        return () =>
            window.removeEventListener('beforeunload', warnBeforeLosingChanges);
    }, []);

    const value = useMemo(
        (): StorageContext => ({
            ...storage,
            addDiagram: async (params) => {
                try {
                    await storage.addDiagram(params);
                } catch (error) {
                    showError(
                        t('storage.create_failed'),
                        getStorageErrorCode(error)
                    );
                    throw error;
                }
            },
        }),
        [storage, showError, t]
    );

    return (
        <storageContext.Provider value={value}>
            {children}
        </storageContext.Provider>
    );
};
