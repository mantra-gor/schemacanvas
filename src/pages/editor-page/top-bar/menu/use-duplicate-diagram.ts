import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/components/toast/use-toast';
import { useDiagram } from '@/hooks/use-diagram';
import { useConfig } from '@/hooks/use-config';
import { useStorage } from '@/hooks/use-storage';

export const useDuplicateDiagram = () => {
    const { currentDiagram } = useDiagram();
    const { duplicateDiagram, flushDiagramChanges } = useStorage();
    const { updateConfig } = useConfig();
    const navigate = useNavigate();
    const { toast } = useToast();
    const { t } = useTranslation();
    const { id, name } = currentDiagram;

    return useCallback(async () => {
        const copyName = t('duplicate_diagram.copy_name', { name });

        try {
            // The copy is made from storage, so edits must get there first
            await flushDiagramChanges();
            const copyId = await duplicateDiagram(id, copyName);
            await updateConfig({ config: { defaultDiagramId: copyId } });

            navigate(`/diagrams/${copyId}`);
            toast({
                title: t('duplicate_diagram.success'),
                description: copyName,
            });
        } catch {
            toast({
                variant: 'destructive',
                title: t('duplicate_diagram.error'),
            });
        }
    }, [
        id,
        name,
        duplicateDiagram,
        flushDiagramChanges,
        updateConfig,
        navigate,
        toast,
        t,
    ]);
};
