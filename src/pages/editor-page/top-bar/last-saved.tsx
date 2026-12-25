import React, { useEffect, useState } from 'react';
import TimeAgo from 'timeago-react';
import { useDiagram } from '@/hooks/use-diagram';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { useTranslation } from 'react-i18next';
import type { LocaleFunc } from 'timeago.js';
import { register as registerLocale } from 'timeago.js';
import { Check, LoaderCircle, TriangleAlert } from 'lucide-react';
import { useSaveStatus } from '@/hooks/use-save-status';
import { focusRing } from '@/components/styles';
import { cn } from '@/lib/utils';

export interface LastSavedProps {}

const timeAgolocaleFromLanguage = async (
    language: string
): Promise<{ locale: LocaleFunc; lang: string }> => {
    let locale: LocaleFunc;
    let lang: string;
    switch (language) {
        case 'es':
            locale = (await import('timeago.js/lib/lang/es')).default;
            lang = 'es';
            break;
        case 'fr':
            locale = (await import('timeago.js/lib/lang/fr')).default;
            lang = 'fr';
            break;
        case 'de':
            locale = (await import('timeago.js/lib/lang/de')).default;
            lang = 'de';
            break;
        case 'hi':
            locale = (await import('timeago.js/lib/lang/hi_IN')).default;
            lang = 'hi_IN';
            break;
        case 'ja':
            locale = (await import('timeago.js/lib/lang/ja')).default;
            lang = 'ja';
            break;
        case 'ko_KR':
            locale = (await import('timeago.js/lib/lang/ko')).default;
            lang = 'ko';
            break;
        case 'ru':
            locale = (await import('timeago.js/lib/lang/ru')).default;
            lang = 'ru';
            break;
        case 'zh_CN':
            locale = (await import('timeago.js/lib/lang/zh_CN')).default;
            lang = 'zh_CN';
            break;
        case 'zh_TW':
            locale = (await import('timeago.js/lib/lang/zh_TW')).default;
            lang = 'zh_TW';
            break;
        case 'pt_BR':
            locale = (await import('timeago.js/lib/lang/pt_BR')).default;
            lang = 'pt_BR';
            break;
        case 'bn':
            locale = (await import('timeago.js/lib/lang/bn_IN')).default;
            lang = 'bn';
            break;
        default:
            locale = (await import('timeago.js/lib/lang/en_US')).default;
            lang = 'en_US';
            break;
    }
    return { locale, lang };
};

export const LastSaved: React.FC<LastSavedProps> = () => {
    const { currentDiagram } = useDiagram();
    const { status, lastSavedAt, errorMessage } = useSaveStatus();
    const { t, i18n } = useTranslation();
    const [language, setLanguage] = useState<string>('en_US');

    useEffect(() => {
        const updateLocale = async () => {
            const { locale, lang } = await timeAgolocaleFromLanguage(
                i18n.language
            );

            registerLocale(lang, locale);
            setLanguage(lang);
        };

        updateLocale();
    }, [i18n.language]);

    if (!currentDiagram.id) {
        return null;
    }

    const savedAt = lastSavedAt ?? currentDiagram.updatedAt;
    const hasError = status === 'error';
    const tooltip = hasError
        ? t('save_status.error_description', {
              message: errorMessage ?? t('save_status.unknown_error'),
          })
        : `${t('last_saved')}: ${savedAt.toLocaleString()}`;

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <span
                    role="status"
                    tabIndex={0}
                    className={cn(
                        'flex h-7 shrink-0 items-center gap-1.5 rounded-md px-1.5 text-xs whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0',
                        hasError ? 'text-danger' : 'text-muted-foreground',
                        focusRing
                    )}
                >
                    {hasError ? (
                        <>
                            <TriangleAlert />
                            {t('save_status.error')}
                        </>
                    ) : status === 'saving' ? (
                        <>
                            <LoaderCircle className="animate-spin" />
                            <span className="max-md:sr-only">
                                {t('save_status.saving')}
                            </span>
                        </>
                    ) : (
                        <>
                            <Check className="text-success" />
                            <span className="max-md:sr-only">
                                {t('save_status.saved')}
                            </span>
                            <TimeAgo
                                className="hidden xl:inline"
                                aria-hidden="true"
                                datetime={savedAt}
                                locale={language}
                            />
                        </>
                    )}
                </span>
            </TooltipTrigger>
            <TooltipContent>{tooltip}</TooltipContent>
        </Tooltip>
    );
};
