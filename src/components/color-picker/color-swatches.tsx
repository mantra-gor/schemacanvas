import React from 'react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { focusRing } from '@/components/styles';
import { colorOptions } from '@/lib/colors';
import { cn } from '@/lib/utils';

export interface ColorSwatchesProps {
    color: string;
    onChange: (color: string) => void;
    disabled?: boolean;
    className?: string;
}

/** The colours that tables, areas and notes can have, as small tiles. */
export const ColorSwatches: React.FC<ColorSwatchesProps> = ({
    color,
    onChange,
    disabled,
    className,
}) => {
    const { t } = useTranslation();

    return (
        <div
            role="group"
            aria-label={t('side_panel.change_color')}
            className={cn('grid grid-cols-6 gap-1.5', className)}
        >
            {colorOptions.map((option, index) => (
                <button
                    key={option}
                    type="button"
                    disabled={disabled}
                    aria-label={t('color_picker.color', { number: index + 1 })}
                    aria-pressed={option === color}
                    className={cn(
                        'flex h-7 items-center justify-center rounded-md border border-foreground/10 text-tag-foreground transition-[border-color] hover:border-foreground disabled:pointer-events-none aria-pressed:border-foreground max-md:h-10',
                        focusRing
                    )}
                    style={{ backgroundColor: option }}
                    onClick={() => onChange(option)}
                >
                    {option === color ? <Check className="size-4" /> : null}
                </button>
            ))}
        </div>
    );
};
