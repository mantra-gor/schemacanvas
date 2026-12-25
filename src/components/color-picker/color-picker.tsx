import React from 'react';
import { useTranslation } from 'react-i18next';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/popover/popover';
import { focusRing } from '@/components/styles';
import { cn } from '@/lib/utils';
import { ColorSwatches } from './color-swatches';

export interface ColorPickerProps {
    color: string;
    onChange: (color: string) => void;
    disabled?: boolean;
    popoverOnMouseDown?: (e: React.MouseEvent) => void;
    popoverOnClick?: (e: React.MouseEvent) => void;
}

/** A tile in the current colour that opens the colours to choose from. */
export const ColorPicker = React.forwardRef<
    React.ElementRef<typeof PopoverTrigger>,
    ColorPickerProps
>(({ color, onChange, disabled, popoverOnMouseDown, popoverOnClick }, ref) => {
    const { t } = useTranslation();
    const label = t('side_panel.change_color');

    return (
        <Popover>
            <PopoverTrigger
                ref={ref}
                type="button"
                disabled={disabled}
                aria-label={label}
                title={label}
                className={cn(
                    'h-6 w-8 shrink-0 rounded-md border border-foreground/15 transition-[border-color] enabled:hover:border-foreground/60',
                    focusRing
                )}
                style={{ backgroundColor: color }}
            />
            <PopoverContent
                className="w-60 p-3"
                onMouseDown={popoverOnMouseDown}
                onClick={popoverOnClick}
            >
                <ColorSwatches color={color} onChange={onChange} />
            </PopoverContent>
        </Popover>
    );
});

ColorPicker.displayName = 'ColorPicker';
