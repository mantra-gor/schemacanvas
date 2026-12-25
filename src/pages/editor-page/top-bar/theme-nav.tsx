import React from 'react';
import { useTranslation } from 'react-i18next';
import { Monitor, Moon, Sun } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import type { Theme } from '@/context/theme-context/theme-context';
import { useTheme } from '@/hooks/use-theme';
import { TopBarButton } from './top-bar-button';

const themes = [
    { value: 'light', icon: Sun },
    { value: 'dark', icon: Moon },
    { value: 'system', icon: Monitor },
] as const;

export const ThemeNav: React.FC = () => {
    const { t } = useTranslation();
    const { theme, setTheme, effectiveTheme } = useTheme();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <TopBarButton
                    icon={effectiveTheme === 'dark' ? Moon : Sun}
                    label={t('menu.view.theme')}
                />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8}>
                <DropdownMenuRadioGroup
                    value={theme}
                    onValueChange={(value) => setTheme(value as Theme)}
                >
                    {themes.map(({ value, icon: Icon }) => (
                        <DropdownMenuRadioItem key={value} value={value}>
                            <Icon className="size-4 opacity-70" />
                            {t(`theme.${value}`)}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};
