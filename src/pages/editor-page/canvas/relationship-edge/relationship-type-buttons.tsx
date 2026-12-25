import React from 'react';
import { useTranslation } from 'react-i18next';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { focusRing } from '@/components/styles';
import type { RelationshipType } from '@/lib/domain/db-relationship';
import { cn } from '@/lib/utils';
import { RelationshipTypePicture } from './relationship-type-picture';

const shortNames: Record<RelationshipType, string> = {
    one_to_one: '1:1',
    one_to_many: '1:N',
    many_to_one: 'N:1',
    many_to_many: 'N:N',
};

export interface RelationshipTypeButtonsProps {
    types: RelationshipType[];
    value: RelationshipType;
    onChange: (type: RelationshipType) => void;
    disabled?: boolean;
}

/** The types of relationships as pictures of their lines. */
export const RelationshipTypeButtons: React.FC<
    RelationshipTypeButtonsProps
> = ({ types, value, onChange, disabled }) => {
    const { t } = useTranslation();

    return (
        <div
            role="group"
            aria-label={t('canvas.relationship_type')}
            className="flex gap-1.5"
        >
            {types.map((type) => (
                <Tooltip key={type}>
                    <TooltipTrigger asChild>
                        <button
                            type="button"
                            aria-label={t(`relationship_type.${type}`)}
                            aria-pressed={type === value}
                            disabled={disabled}
                            className={cn(
                                'flex h-12 flex-1 flex-col items-center justify-center gap-1 rounded-md border px-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50 aria-pressed:border-highlight aria-pressed:bg-selected aria-pressed:text-selected-foreground',
                                focusRing
                            )}
                            onClick={() => onChange(type)}
                        >
                            <RelationshipTypePicture type={type} />
                            <span className="font-mono text-2xs leading-none">
                                {shortNames[type]}
                            </span>
                        </button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">
                        {t(`relationship_type.${type}`)}
                    </TooltipContent>
                </Tooltip>
            ))}
        </div>
    );
};
