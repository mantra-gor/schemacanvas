import React from 'react';
import { FileCode2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { objectIcons } from '@/components/object-chip/object-icons';
import { useAddObjects } from '@/hooks/use-add-objects';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useDiagram } from '@/hooks/use-diagram';
import { useDialog } from '@/hooks/use-dialog';
import { useLocalConfig } from '@/hooks/use-local-config';
import { getOperatingSystem } from '@/lib/utils';

const TableIcon = objectIcons.table;
const zoomKey = getOperatingSystem() === 'mac' ? '⌘' : 'Ctrl';

/** What an empty diagram shows: the ways to begin. */
export const StartCard: React.FC = () => {
    const { t } = useTranslation();
    const { databaseType } = useDiagram();
    const { addTable } = useAddObjects();
    const { openImportDatabaseDialog } = useDialog();
    const { scrollAction } = useLocalConfig();
    const { isMd: isDesktop } = useBreakpoint('md');

    const hint = !isDesktop
        ? t('canvas.start.hint_touch')
        : scrollAction === 'zoom'
          ? t('canvas.start.hint_scroll_zooms')
          : t('canvas.start.hint_scroll_pans', { key: zoomKey });

    return (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4">
            <section
                aria-labelledby="start-card-title"
                className="pointer-events-auto flex w-full max-w-sm flex-col items-center rounded-xl border bg-card p-6 text-center text-card-foreground shadow-lg shadow-overlay/10 dark:shadow-overlay/50"
            >
                <h2
                    id="start-card-title"
                    className="text-lg font-semibold tracking-tight"
                >
                    {t('canvas.start.title')}
                </h2>
                <p className="mt-1 text-[13px] text-balance text-muted-foreground">
                    {t('canvas.start.description')}
                </p>
                <div className="mt-5 flex w-full flex-col gap-2">
                    <Button className="h-10" onClick={addTable}>
                        <TableIcon />
                        {t('canvas.start.add_table')}
                    </Button>
                    <Button
                        variant="outline"
                        className="h-10"
                        onClick={() =>
                            openImportDatabaseDialog({
                                databaseType,
                                importMethods: ['ddl', 'dbml'],
                            })
                        }
                    >
                        <FileCode2 />
                        {t('canvas.start.import')}
                    </Button>
                </div>
                <p className="mt-5 text-xs text-muted-foreground">{hint}</p>
            </section>
        </div>
    );
};
