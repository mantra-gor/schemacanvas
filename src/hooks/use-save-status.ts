import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { saveStatusStore } from '@/context/storage-context/save-status-store';

export type SaveStatus = 'saved' | 'saving' | 'error';

export interface SaveStatusResult {
    status: SaveStatus;
    lastSavedAt: Date | null;
    errorMessage: string | null;
}

export const useSaveStatus = (): SaveStatusResult => {
    const { t } = useTranslation();
    const { status, lastSavedAt, errorCode } = useSyncExternalStore(
        saveStatusStore.subscribe,
        saveStatusStore.getSnapshot
    );

    return {
        status,
        lastSavedAt,
        errorMessage: errorCode ? t(`storage.errors.${errorCode}`) : null,
    };
};
