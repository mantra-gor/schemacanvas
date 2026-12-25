import { createContext } from 'react';
import { emptyFn } from '@/lib/utils';
import type { EditorConfig } from '@/lib/domain/config';

export interface ConfigContext {
    config?: EditorConfig;
    updateConfig: (params: {
        config?: Partial<EditorConfig>;
        updateFn?: (config: EditorConfig) => EditorConfig;
    }) => Promise<void>;
}

export const ConfigContext = createContext<ConfigContext>({
    config: undefined,
    updateConfig: emptyFn,
});
