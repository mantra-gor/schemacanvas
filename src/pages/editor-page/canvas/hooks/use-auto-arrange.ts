import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAlert } from '@/context/alert-context/alert-context';
import { useCanvas } from '@/hooks/use-canvas';

/** Arranges all tables, after asking: it changes every position. */
export const useAutoArrange = () => {
    const { t } = useTranslation();
    const { showAlert } = useAlert();
    const { reorderTables } = useCanvas();

    return useCallback(
        () =>
            showAlert({
                title: t('reorder_diagram_alert.title'),
                description: t('reorder_diagram_alert.description'),
                actionLabel: t('reorder_diagram_alert.reorder'),
                closeLabel: t('reorder_diagram_alert.cancel'),
                onAction: reorderTables,
            }),
        [t, showAlert, reorderTables]
    );
};
