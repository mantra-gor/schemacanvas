import React from 'react';
import { useTranslation } from 'react-i18next';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/select/select';
import type {
    ReferentialAction,
    RelationshipType,
} from '@/lib/domain/db-relationship';
import { REFERENTIAL_ACTIONS } from '@/lib/domain/db-relationship';
import { cn } from '@/lib/utils';

const DEFAULT_ACTION = 'default';

const RELATIONSHIP_TYPES: RelationshipType[] = [
    'one_to_one',
    'one_to_many',
    'many_to_one',
    'many_to_many',
];

export interface CardinalitySelectProps {
    value: RelationshipType;
    onChange: (value: RelationshipType) => void;
    options?: RelationshipType[];
    disabled?: boolean;
    'aria-label': string;
}

export const CardinalitySelect: React.FC<CardinalitySelectProps> = ({
    value,
    onChange,
    options = RELATIONSHIP_TYPES,
    disabled,
    'aria-label': ariaLabel,
}) => {
    const { t } = useTranslation();

    return (
        <Select
            value={value}
            onValueChange={(type) => onChange(type as RelationshipType)}
            disabled={disabled}
        >
            <SelectTrigger className="h-8" aria-label={ariaLabel}>
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {options.map((type) => (
                    <SelectItem key={type} value={type}>
                        {t(`relationship_type.${type}`)}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
};

export interface ReferentialActionSelectProps {
    value: ReferentialAction | null | undefined;
    onChange: (value: ReferentialAction | null) => void;
    disabled?: boolean;
    className?: string;
    'aria-label': string;
}

export const ReferentialActionSelect: React.FC<
    ReferentialActionSelectProps
> = ({ value, onChange, disabled, className, 'aria-label': ariaLabel }) => {
    const { t } = useTranslation();

    return (
        <Select
            value={value ?? DEFAULT_ACTION}
            onValueChange={(action) =>
                onChange(
                    action === DEFAULT_ACTION
                        ? null
                        : (action as ReferentialAction)
                )
            }
            disabled={disabled}
        >
            <SelectTrigger
                className={cn('h-8', className)}
                aria-label={ariaLabel}
            >
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value={DEFAULT_ACTION}>
                    {t('referential_actions.default')}
                </SelectItem>
                {REFERENTIAL_ACTIONS.map((action) => (
                    <SelectItem key={action} value={action}>
                        {action.toUpperCase()}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
};
