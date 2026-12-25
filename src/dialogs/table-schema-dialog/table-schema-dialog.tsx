import React, { useState } from 'react';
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
import type { DBTable } from '@/lib/domain/db-table';
import { SelectBox } from '@/components/select-box/select-box';
import type { DBSchema } from '@/lib/domain/db-schema';
import { schemaNameToSchemaId } from '@/lib/domain/db-schema';
import type { BaseDialogProps } from '../common/base-dialog-props';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/input/input';
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from '@/components/tabs/tabs';
import { useDiagram } from '@/hooks/use-diagram';
import { defaultSchemas } from '@/lib/data/default-schemas';
import { FormRow } from '../common/form-row';

interface TableSchemaFormProps {
    table?: DBTable;
    schemas: DBSchema[];
    onConfirm: ({ schema }: { schema: DBSchema }) => void;
    allowSchemaCreation?: boolean;
}

export interface TableSchemaDialogProps
    extends BaseDialogProps, TableSchemaFormProps {}

const TableSchemaForm: React.FC<TableSchemaFormProps> = ({
    table,
    schemas,
    onConfirm,
    allowSchemaCreation = false,
}) => {
    const { t } = useTranslation();
    const { databaseType } = useDiagram();
    const defaultSchemaName = defaultSchemas[databaseType];
    const hasSchemas = schemas.length > 0;
    const [selectedSchemaId, setSelectedSchemaId] = useState(
        table?.schema ? schemaNameToSchemaId(table.schema) : schemas[0]?.id
    );
    const [isCreatingNew, setIsCreatingNew] = useState(!hasSchemas);
    const [newSchemaName, setNewSchemaName] = useState(
        hasSchemas ? '' : (defaultSchemaName ?? '')
    );

    const newName = newSchemaName.trim();
    const schema = isCreatingNew
        ? newName
            ? {
                  id: schemaNameToSchemaId(newName),
                  name: newName,
                  tableCount: 0,
              }
            : undefined
        : schemas.find(({ id }) => id === selectedSchemaId);
    const texts = !hasSchemas
        ? 'create_table_schema_dialog'
        : table
          ? 'update_table_schema_dialog'
          : 'new_table_schema_dialog';

    const nameLabel = t('create_table_schema_dialog.name');
    const schemaSelect = (
        <FormRow label={nameLabel}>
            <SelectBox
                options={schemas.map(({ id, name }) => ({
                    value: id,
                    label: name,
                }))}
                value={selectedSchemaId}
                onChange={(value) => setSelectedSchemaId(value as string)}
                aria-label={nameLabel}
            />
        </FormRow>
    );
    const nameInput = (
        <FormRow label={nameLabel}>
            <Input
                className="max-sm:h-10"
                aria-label={nameLabel}
                value={newSchemaName}
                onChange={(e) => setNewSchemaName(e.target.value)}
                placeholder={
                    defaultSchemaName
                        ? t('create_table_schema_dialog.name_placeholder', {
                              name: defaultSchemaName,
                          })
                        : undefined
                }
                autoFocus={hasSchemas}
            />
        </FormRow>
    );

    return (
        <>
            <DialogHeader>
                <DialogTitle>{t(`${texts}.title`)}</DialogTitle>
                <DialogDescription>
                    {t(`${texts}.description`, { tableName: table?.name })}
                </DialogDescription>
            </DialogHeader>
            {allowSchemaCreation && hasSchemas ? (
                <Tabs
                    value={isCreatingNew ? 'new' : 'existing'}
                    onValueChange={(value) => setIsCreatingNew(value === 'new')}
                >
                    <TabsList className="mb-4 w-full max-sm:h-12">
                        <TabsTrigger value="existing" className="flex-1">
                            {t('create_table_schema_dialog.select_existing')}
                        </TabsTrigger>
                        <TabsTrigger value="new" className="flex-1">
                            {t('create_table_schema_dialog.create_new')}
                        </TabsTrigger>
                    </TabsList>
                    <TabsContent value="existing" tabIndex={-1}>
                        {schemaSelect}
                    </TabsContent>
                    <TabsContent value="new" tabIndex={-1}>
                        {nameInput}
                    </TabsContent>
                </Tabs>
            ) : isCreatingNew ? (
                nameInput
            ) : (
                schemaSelect
            )}
            <DialogFooter>
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        {t(`${texts}.cancel`)}
                    </Button>
                </DialogClose>
                <DialogClose asChild>
                    <Button
                        type="button"
                        onClick={() => schema && onConfirm({ schema })}
                        disabled={!schema}
                    >
                        {isCreatingNew
                            ? t('create_table_schema_dialog.create')
                            : t(`${texts}.confirm`)}
                    </Button>
                </DialogClose>
            </DialogFooter>
        </>
    );
};

export const TableSchemaDialog: React.FC<TableSchemaDialogProps> = ({
    dialog,
    ...formProps
}) => {
    const { closeTableSchemaDialog } = useDialog();

    return (
        <Dialog
            {...dialog}
            onOpenChange={(open) => {
                if (!open) {
                    closeTableSchemaDialog();
                }

                setTimeout(() => (document.body.style.pointerEvents = ''), 500);
            }}
        >
            <DialogContent className="max-w-md" showClose>
                {/* Appears with the dialog, so it begins anew each time */}
                <TableSchemaForm {...formProps} />
            </DialogContent>
        </Dialog>
    );
};
