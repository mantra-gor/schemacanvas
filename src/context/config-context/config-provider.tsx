import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { ConfigContext } from './config-context';

import { useStorage } from '@/hooks/use-storage';
import { toast } from '@/components/toast/use-toast';
import type { EditorConfig } from '@/lib/domain/config';
import { getStorageErrorCode } from '../storage-context/storage-errors';

const defaultConfig: EditorConfig = { defaultDiagramId: '' };

export const ConfigProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    const { getConfig, updateConfig: storeConfig } = useStorage();
    const { t } = useTranslation();
    const [config, setConfig] = useState<EditorConfig | undefined>();
    const configRef = useRef<EditorConfig>(defaultConfig);

    useEffect(() => {
        const loadConfig = async () => {
            try {
                configRef.current = (await getConfig()) ?? defaultConfig;
            } catch (error) {
                // The editor still has to start, so that the user can read
                // what is wrong.
                toast({
                    title: t('storage.open_failed'),
                    description: t(
                        `storage.errors.${getStorageErrorCode(error)}`
                    ),
                    variant: 'destructive',
                });
            }
            setConfig(configRef.current);
        };

        loadConfig();
    }, [getConfig, t]);

    const updateConfig: ConfigContext['updateConfig'] = useCallback(
        async ({ config, updateFn }) => {
            configRef.current = updateFn
                ? updateFn(configRef.current)
                : { ...configRef.current, ...config };
            setConfig(configRef.current);

            try {
                await storeConfig(configRef.current);
            } catch (error) {
                // Only the last opened diagram is kept here; not worth
                // interrupting the user for.
                console.error('Saving the settings failed', error);
            }
        },
        [storeConfig]
    );

    const value = useMemo(
        (): ConfigContext => ({ config, updateConfig }),
        [config, updateConfig]
    );

    return (
        <ConfigContext.Provider value={value}>
            {children}
        </ConfigContext.Provider>
    );
};
