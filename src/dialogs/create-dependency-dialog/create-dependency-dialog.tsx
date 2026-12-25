import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import type { SelectBoxOption } from '@/components/select-box/select-box';
import { SelectBox } from '@/components/select-box/select-box';
import { useDiagram } from '@/hooks/use-diagram';
import { useDialog } from '@/hooks/use-dialog';
import { useLayout } from '@/hooks/use-layout';
import { useLocalConfig } from '@/hooks/use-local-config';
import type { DBTable } from '@/lib/domain/db-table';
import type { BaseDialogProps } from '../common/base-dialog-props';
import { FormRow } from '../common/form-row';
import { ObjectPair } from '../common/object-pair';

export interface CreateDependencyDialogProps extends BaseDialogProps {}

const toOption = (table: DBTable): SelectBoxOption => ({
    label: table.name,
    value: table.id,
    description: table.schema ? `(${table.schema})` : undefined,
});

export const CreateDependencyDialog: React.FC<CreateDependencyDialogProps> = ({
    dialog,
}) => {
    const { t } = useTranslation();
    const { closeCreateDependencyDialog } = useDialog();
    const { tables, dependencies, createDependency } = useDiagram();
    const { inspect } = useLayout();
    const { setShowDBViews } = useLocalConfig();
    const [viewId, setViewId] = useState<string>();
    const [tableId, setTableId] = useState<string>();

    useEffect(() => {
        if (dialog.open) {
            setViewId(undefined);
            setTableId(undefined);
        }
    }, [dialog.open]);

    const viewOptions = useMemo(
        () => tables.filter((table) => table.isView).map(toOption),
        [tables]
    );
    const tableOptions = useMemo(
        () => tables.filter((table) => table.id !== viewId).map(toOption),
        [tables, viewId]
    );

    const alreadyExists = dependencies.some(
        (dependency) =>
            dependency.dependentTableId === viewId &&
            dependency.tableId === tableId
    );
    const message =
        viewOptions.length === 0
            ? t('create_dependency_dialog.no_views')
            : alreadyExists
              ? t('create_dependency_dialog.already_exists')
              : null;

    const handleCreate = async () => {
        if (!viewId || !tableId) {
            return;
        }

        closeCreateDependencyDialog();
        const dependency = await createDependency({
            tableId,
            dependentTableId: viewId,
        });
        setShowDBViews(true);
        inspect({ kind: 'dependency', id: dependency.id });
    };

    const renderSelect = (
        label: string,
        placeholder: string,
        options: SelectBoxOption[],
        value: string | undefined,
        onChange: (id: string) => void
    ) => (
        <FormRow label={label}>
            <SelectBox
                options={options}
                value={value}
                onChange={(value) => onChange(value as string)}
                disabled={viewOptions.length === 0}
                aria-label={label}
                placeholder={placeholder}
                emptyPlaceholder={t('create_dependency_dialog.not_found')}
            />
        </FormRow>
    );

    return (
        <Dialog
            {...dialog}
            onOpenChange={(open) => {
                if (!open) {
                    closeCreateDependencyDialog();
                }
            }}
        >
            <DialogContent className="max-w-xl" showClose>
                <DialogHeader>
                    <DialogTitle>
                        {t('create_dependency_dialog.title')}
                    </DialogTitle>
                    <DialogDescription>
                        {t('create_dependency_dialog.description')}
                    </DialogDescription>
                </DialogHeader>
                <ObjectPair
                    kind="dependency"
                    first={renderSelect(
                        t('create_dependency_dialog.view'),
                        t('create_dependency_dialog.select_view'),
                        viewOptions,
                        viewId,
                        (id) => {
                            setViewId(id);
                            if (id === tableId) setTableId(undefined);
                        }
                    )}
                    second={renderSelect(
                        t('create_dependency_dialog.depends_on'),
                        t('create_dependency_dialog.select_table'),
                        tableOptions,
                        tableId,
                        setTableId
                    )}
                />
                {message ? (
                    <p role="status" className="text-sm text-muted-foreground">
                        {message}
                    </p>
                ) : null}
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            {t('create_dependency_dialog.cancel')}
                        </Button>
                    </DialogClose>
                    <Button
                        type="button"
                        disabled={!viewId || !tableId || alreadyExists}
                        onClick={handleCreate}
                    >
                        {t('create_dependency_dialog.create')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
