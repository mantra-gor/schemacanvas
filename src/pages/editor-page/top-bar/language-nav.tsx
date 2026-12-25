import React from 'react';
import { useTranslation } from 'react-i18next';
import { Languages } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import { MenuEntries } from './menu/menu-entries';
import { useLanguageEntries } from './menu/use-language-entries';
import { TopBarButton } from './top-bar-button';

const LanguageEntries: React.FC = () => (
    <MenuEntries entries={useLanguageEntries()} />
);

export const LanguageNav: React.FC = () => {
    const { t } = useTranslation();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <TopBarButton
                    icon={Languages}
                    label={t('language_select.change_language')}
                />
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                sideOffset={8}
                collisionPadding={8}
                className="max-h-[min(26rem,var(--radix-dropdown-menu-content-available-height))] overflow-y-auto whitespace-nowrap"
            >
                <LanguageEntries />
            </DropdownMenuContent>
        </DropdownMenu>
    );
};
