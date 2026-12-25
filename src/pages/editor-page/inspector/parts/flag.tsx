import React from 'react';
import { Checkbox } from '@/components/checkbox/checkbox';

export interface FlagProps {
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    disabled?: boolean;
}

/** A property that is either on or off. */
export const Flag: React.FC<FlagProps> = ({
    label,
    checked,
    onChange,
    disabled,
}) => (
    <label className="flex w-fit items-center gap-2 text-[13px] max-md:h-10">
        <Checkbox
            checked={checked}
            disabled={disabled}
            onCheckedChange={(value) => onChange(value === true)}
        />
        {label}
    </label>
);
