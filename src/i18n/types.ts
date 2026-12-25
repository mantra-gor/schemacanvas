import type { en } from './locales/en';

type DeepPartial<T> = {
    [K in keyof T]?: T[K] extends Record<string, unknown>
        ? DeepPartial<T[K]>
        : T[K];
};

// English is the complete source of truth. Every other locale may omit keys:
// i18next falls back to English for anything missing.
export type LanguageTranslation = DeepPartial<typeof en>;

export type LanguageMetadata = {
    name: string;
    nativeName: string;
    code: string;
};
