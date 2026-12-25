import React, { useId, useMemo } from 'react';
import { ChevronDown, CircleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DraftTextarea } from '@/components/draft-input/draft-input';
import { focusRing } from '@/components/styles';
import { useDiagram } from '@/hooks/use-diagram';
import { validateCheckConstraintWithDetails } from '@/lib/check-constraints/check-constraints-validator';
import type { DBCheckConstraint } from '@/lib/domain/db-check-constraint';
import { cn } from '@/lib/utils';
import { DeleteButton } from '../../parts/delete-button';
import { ExpandableRow } from '../../parts/expandable-row';
import { panelTextarea } from '../../parts/styles';
import { Property } from '../../parts/inspector-layout';

const text = 'side_panel.tables_section.table.check_constraint_actions';

export interface CheckRowProps {
    tableId: string;
    check: DBCheckConstraint;
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    /** It was just added: the cursor goes into its expression. */
    isNew: boolean;
}

/** One check: its expression, which opens to be edited. */
export const CheckRow: React.FC<CheckRowProps> = ({
    tableId,
    check,
    isOpen,
    onOpenChange,
    isNew,
}) => {
    const id = useId();
    const { t } = useTranslation();
    const { readonly, updateCheckConstraint, removeCheckConstraint } =
        useDiagram();
    const { expression } = check;
    const error = useMemo(() => {
        // An empty one is not wrong, it is still being written
        if (!expression.trim()) return undefined;
        const result = validateCheckConstraintWithDetails(expression);
        return result.isValid ? undefined : result.error;
    }, [expression]);

    return (
        <ExpandableRow
            isOpen={isOpen}
            details={
                <>
                    <Property
                        label={t(`${text}.expression`)}
                        htmlFor={id}
                        stacked
                    >
                        <DraftTextarea
                            id={id}
                            autoFocus={isNew}
                            value={expression}
                            onCommit={(expression) =>
                                updateCheckConstraint(tableId, check.id, {
                                    expression,
                                })
                            }
                            placeholder={t(`${text}.placeholder`)}
                            readOnly={readonly}
                            aria-invalid={!!error}
                            aria-describedby={error ? `${id}-error` : undefined}
                            className={cn(
                                panelTextarea,
                                'font-mono md:text-xs'
                            )}
                        />
                    </Property>
                    {error ? (
                        <p
                            id={`${id}-error`}
                            className="text-xs wrap-anywhere text-danger"
                        >
                            {error}
                        </p>
                    ) : null}
                    {!readonly ? (
                        <DeleteButton
                            label={t(`${text}.delete`)}
                            onClick={() =>
                                removeCheckConstraint(tableId, check.id)
                            }
                        />
                    ) : null}
                </>
            }
        >
            <button
                type="button"
                aria-expanded={isOpen}
                title={expression}
                className={cn(
                    'flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left transition-colors hover:bg-accent max-md:h-11',
                    focusRing
                )}
                onClick={() => onOpenChange(!isOpen)}
            >
                {error ? (
                    <CircleAlert className="size-3.5 shrink-0 text-danger" />
                ) : null}
                <span
                    className={cn(
                        'min-w-0 flex-1 truncate text-xs',
                        expression ? 'font-mono' : 'text-muted-foreground'
                    )}
                >
                    {expression || t(`${text}.empty`)}
                </span>
                <ChevronDown
                    className={cn(
                        'size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none',
                        isOpen && 'rotate-180'
                    )}
                />
            </button>
        </ExpandableRow>
    );
};
