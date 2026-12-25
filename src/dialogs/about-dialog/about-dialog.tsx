import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { HardDrive, Scale, GitFork } from 'lucide-react';
import { AppLogo } from '@/components/app-logo/app-logo';
import { Button } from '@/components/button/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import { Link } from '@/components/link/link';
import { useDialog } from '@/hooks/use-dialog';
import {
    APP_DESCRIPTION,
    APP_NAME,
    APP_VERSION,
    LICENSE_NAME,
    NOTICE_URL,
    SOURCE_URL,
} from '@/lib/app-info';
import type { BaseDialogProps } from '../common/base-dialog-props';

export interface AboutDialogProps extends BaseDialogProps {}

export const AboutDialog: React.FC<AboutDialogProps> = ({ dialog }) => {
    const { t } = useTranslation();
    const { closeAboutDialog } = useDialog();

    return (
        <Dialog
            {...dialog}
            onOpenChange={(open) => {
                if (!open) {
                    closeAboutDialog();
                }
            }}
        >
            <DialogContent className="max-w-md" showClose>
                <DialogHeader>
                    <DialogTitle>
                        {t('about_dialog.title', { appName: APP_NAME })}
                    </DialogTitle>
                    <DialogDescription>{APP_DESCRIPTION}</DialogDescription>
                </DialogHeader>
                <div className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2">
                    <AppLogo />
                    <span className="text-sm text-muted-foreground">
                        {t('about_dialog.version', { version: APP_VERSION })}
                    </span>
                </div>
                <ul className="flex flex-col gap-3 text-sm">
                    <li className="flex gap-3">
                        <HardDrive className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                        <span>{t('about_dialog.privacy')}</span>
                    </li>
                    <li className="flex gap-3">
                        <GitFork className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                        <span>
                            <Trans
                                i18nKey="about_dialog.attribution"
                                components={{
                                    notice: (
                                        <Link
                                            href={NOTICE_URL}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        />
                                    ),
                                }}
                            />
                        </span>
                    </li>
                    <li className="flex gap-3">
                        <Scale className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                        <span>
                            {t('about_dialog.license', {
                                licenseName: LICENSE_NAME,
                            })}{' '}
                            <Link
                                href={SOURCE_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                {t('about_dialog.source_code')}
                            </Link>
                        </span>
                    </li>
                </ul>
                <DialogFooter>
                    <DialogClose asChild>
                        <Button variant="secondary">{t('dialog.close')}</Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
