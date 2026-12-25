import { useTranslation } from 'react-i18next';
import { languages } from '@/i18n/i18n';
import type { MenuEntry } from './menu-entries';

export const useLanguageEntries = (): MenuEntry[] => {
    const { i18n } = useTranslation();
    const current = i18n.languages.find((code) =>
        languages.some((language) => language.code === code)
    );

    return languages.map(({ code, name, nativeName }) => ({
        type: 'checkbox',
        label: nativeName === name ? name : `${nativeName} (${name})`,
        checked: code === current,
        onSelect: () => i18n.changeLanguage(code),
    }));
};
