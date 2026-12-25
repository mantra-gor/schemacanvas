import React, { useCallback, useEffect, useState } from 'react';
import { useDialog } from '@/hooks/use-dialog';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import { Button } from '@/components/button/button';
import type { BaseDialogProps } from '../common/base-dialog-props';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '@/components/file-uploader/file-uploader';
import { useStorage } from '@/hooks/use-storage';
import { useNavigate } from 'react-router-dom';
import { diagramFromJSONInputWithNotices } from '@/lib/export-import-utils';
import { useToast } from '@/components/toast/use-toast';
import { Alert, AlertDescription, AlertTitle } from '@/components/alert/alert';
import { CircleAlert } from 'lucide-react';

export interface ImportDiagramDialogProps extends BaseDialogProps {}

const EXTENSIONS = ['.json'];

export const ImportDiagramDialog: React.FC<ImportDiagramDialogProps> = ({
    dialog,
}) => {
    const { t } = useTranslation();
    const [file, setFile] = useState<File | null>(null);
    const { addDiagram } = useStorage();
    const navigate = useNavigate();
    const [error, setError] = useState<string | null>(null);
    const { toast } = useToast();

    const handleFileChange = useCallback((file: File | null) => {
        setFile(file);
        setError(null);
    }, []);

    useEffect(() => {
        if (!dialog.open) return;
        setError(null);
        setFile(null);
    }, [dialog.open]);
    const { closeImportDiagramDialog, closeCreateDiagramDialog } = useDialog();

    const handleImport = useCallback(() => {
        if (!file) return;

        const reader = new FileReader();
        reader.onerror = () => {
            setError(t('import_diagram_dialog.error.read_failed'));
        };
        reader.onload = async (e) => {
            const json = e.target?.result;
            if (typeof json !== 'string') {
                setError(t('import_diagram_dialog.error.read_failed'));
                return;
            }

            try {
                const { diagram, notices } =
                    diagramFromJSONInputWithNotices(json);

                // Without a filter only the first schema would be shown
                await addDiagram({ diagram, filter: {} });

                closeImportDiagramDialog();
                closeCreateDiagramDialog();

                navigate(`/diagrams/${diagram.id}`);
                if (notices.length > 0) {
                    toast({
                        title: t('import_diagram_dialog.repaired'),
                        description: (
                            <span className="whitespace-pre-line">
                                {notices.join('\n')}
                            </span>
                        ),
                    });
                }
            } catch (e) {
                setError(
                    e instanceof Error && e.message
                        ? e.message
                        : t('import_diagram_dialog.error.description')
                );
            }
        };
        reader.readAsText(file);
    }, [
        file,
        addDiagram,
        navigate,
        closeImportDiagramDialog,
        closeCreateDiagramDialog,
        t,
        toast,
    ]);

    return (
        <Dialog
            {...dialog}
            onOpenChange={(open) => {
                if (!open) {
                    closeImportDiagramDialog();
                }
            }}
        >
            <DialogContent className="max-w-md" showClose>
                <DialogHeader>
                    <DialogTitle>
                        {t('import_diagram_dialog.title')}
                    </DialogTitle>
                    <DialogDescription>
                        {t('import_diagram_dialog.description')}
                    </DialogDescription>
                </DialogHeader>
                <FileUploader
                    file={file}
                    onFileChange={handleFileChange}
                    extensions={EXTENSIONS}
                />
                {error ? (
                    <Alert variant="destructive">
                        <CircleAlert className="size-4" />
                        <AlertTitle>
                            {t('import_diagram_dialog.error.title')}
                        </AlertTitle>
                        <AlertDescription className="wrap-anywhere">
                            {error}
                        </AlertDescription>
                    </Alert>
                ) : null}
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            {t('import_diagram_dialog.cancel')}
                        </Button>
                    </DialogClose>
                    <Button
                        type="button"
                        onClick={handleImport}
                        disabled={file === null}
                    >
                        {t('import_diagram_dialog.import')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
