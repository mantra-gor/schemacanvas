import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { RelationshipType } from '@/lib/domain/db-relationship';
import { determineCardinalities } from '@/lib/domain/db-relationship';
import { RelationshipLine } from './relationship-line';

const relationshipTypes: RelationshipType[] = [
    'one_to_one',
    'one_to_many',
    'many_to_one',
    'many_to_many',
];

export interface CardinalityPickerProps {
    value: RelationshipType;
    onChange: (value: RelationshipType) => void;
    disabled?: boolean;
    'aria-label': string;
}

/** Chooses how many rows are on each side of a relationship. */
export const CardinalityPicker: React.FC<CardinalityPickerProps> = ({
    value,
    onChange,
    disabled,
    'aria-label': ariaLabel,
}) => {
    const { t } = useTranslation();
    const name = useId();

    return (
        <div
            role="radiogroup"
            aria-label={ariaLabel}
            className="grid grid-cols-2 gap-2"
        >
            {relationshipTypes.map((type) => {
                const { sourceCardinality, targetCardinality } =
                    determineCardinalities(type);

                return (
                    <label
                        key={type}
                        className="relative flex h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-input text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground has-checked:border-ring has-checked:bg-selected has-checked:text-selected-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-1 has-focus-visible:ring-offset-background has-disabled:pointer-events-none has-disabled:not-has-checked:opacity-50"
                    >
                        <input
                            type="radio"
                            name={name}
                            className="sr-only"
                            checked={type === value}
                            disabled={disabled}
                            onChange={() => onChange(type)}
                        />
                        <RelationshipLine
                            source={sourceCardinality}
                            target={targetCardinality}
                        />
                        {t(`relationship_type.${type}`)}
                    </label>
                );
            })}
        </div>
    );
};
