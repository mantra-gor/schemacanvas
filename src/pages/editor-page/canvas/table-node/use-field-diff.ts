import { useMemo } from 'react';
import { useDiff } from '@/context/diff-context/use-diff';
import type { DBField } from '@/lib/domain/db-field';
import { useCanvasNode } from '../canvas-node-context';
import type { DiffStatus } from '../diff-status';

export interface FieldDiff {
    status?: DiffStatus;
    /** The column as it is, and as the new version has it. */
    before: DBField;
    after: DBField;
}

type FieldChanges = {
    [Attribute in keyof DBField]?: {
        old: DBField[Attribute];
        new: DBField[Attribute];
    } | null;
};

/** A column with either the old or the new values of what has changed. */
export const getFieldVersion = (
    field: DBField,
    changes: FieldChanges,
    version: 'old' | 'new'
): DBField => ({
    ...field,
    ...Object.fromEntries(
        Object.entries(changes)
            .filter(([, change]) => !!change)
            .map(([attribute, change]) => [attribute, change![version]])
    ),
});

export const useFieldDiff = (field: DBField, tableId: string): FieldDiff => {
    const { hasDiff } = useCanvasNode();
    const diff = useDiff();

    return useMemo(() => {
        if (!hasDiff) {
            return { before: field, after: field };
        }

        const fieldId = field.id;
        const changes: FieldChanges = {
            name: diff.getFieldNewName({ fieldId }),
            type: diff.getFieldNewType({ fieldId }),
            nullable: diff.getFieldNewNullable({ fieldId }),
            primaryKey: diff.getFieldNewPrimaryKey({ fieldId }),
            characterMaximumLength: diff.getFieldNewCharacterMaximumLength({
                fieldId,
            }),
            precision: diff.getFieldNewPrecision({ fieldId }),
            scale: diff.getFieldNewScale({ fieldId }),
            isArray: diff.getFieldNewIsArray({ fieldId }),
        };
        const status = diff.checkIfFieldRemoved({ fieldId })
            ? 'removed'
            : diff.checkIfNewField({ fieldId })
              ? 'added'
              : !diff.isSummaryOnly &&
                  diff.checkIfFieldHasChange({ fieldId, tableId })
                ? 'changed'
                : undefined;

        return {
            status,
            before: getFieldVersion(field, changes, 'old'),
            after: getFieldVersion(field, changes, 'new'),
        };
    }, [hasDiff, diff, field, tableId]);
};
