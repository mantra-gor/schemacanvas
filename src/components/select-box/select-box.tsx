import React, { useCallback, useMemo, useState } from 'react';
import { ChevronsUpDown, X } from 'lucide-react';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/popover/popover';
import { cn } from '@/lib/utils';
import { SelectBoxList } from './select-box-list';

export interface SelectBoxOption {
    value: string;
    label: string;
    description?: string;
    regex?: string;
    extractRegex?: RegExp;
    group?: string;
    icon?: React.ReactNode;
}

export interface SelectBoxProps {
    options: SelectBoxOption[];
    value?: string[] | string;
    /** Shown for a single value instead of the label of its option */
    valueLabel?: string;
    optionSuffix?: (option: SelectBoxOption) => string;
    onChange?: (
        values: string[] | string,
        regexMatches?: string[] | string
    ) => void;
    placeholder?: string;
    inputPlaceholder?: string;
    emptyPlaceholder?: string;
    className?: string;
    multiple?: boolean;
    oneLine?: boolean;
    keepOrder?: boolean;
    disabled?: boolean;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    popoverClassName?: string;
    readonly?: boolean;
    footerButtons?: React.ReactNode;
    commandOnMouseDown?: (e: React.MouseEvent) => void;
    commandOnClick?: (e: React.MouseEvent) => void;
    onSearchChange?: (search: string) => void;
    /** Offers what was typed when it can be used but is not in the list */
    createOption?: (search: string) => SelectBoxOption | undefined;
    modal?: boolean;
    id?: string;
    'aria-label'?: string;
}

/** A field with a list to choose from that can be searched. */
export const SelectBox: React.FC<SelectBoxProps> = ({
    placeholder,
    className,
    options,
    value,
    valueLabel,
    onChange,
    multiple,
    oneLine,
    keepOrder,
    disabled,
    open,
    onOpenChange,
    popoverClassName,
    readonly,
    footerButtons,
    modal = true,
    id,
    'aria-label': ariaLabel,
    ...listProps
}) => {
    const [isOpenHere, setIsOpenHere] = useState(false);
    const isOpen = open ?? isOpenHere;

    const setIsOpen = useCallback(
        (isOpen: boolean) => {
            setIsOpenHere(isOpen);
            onOpenChange?.(isOpen);
            setTimeout(() => (document.body.style.pointerEvents = ''), 500);
        },
        [onOpenChange]
    );

    const select = (selectedValue: string, regexMatches?: string[]) => {
        if (!multiple) {
            onChange?.(selectedValue, regexMatches);
            setIsOpen(false);
            return;
        }
        const values = Array.isArray(value) ? value : [];
        onChange?.(
            values.includes(selectedValue)
                ? values.filter((v) => v !== selectedValue)
                : [...values, selectedValue]
        );
    };

    const selectedOptions = useMemo(() => {
        if (!Array.isArray(value)) return [];
        const selected = options.filter((o) => value.includes(o.value));
        return keepOrder
            ? selected.sort(
                  (a, b) => value.indexOf(a.value) - value.indexOf(b.value)
              )
            : selected;
    }, [options, value, keepOrder]);

    const tags = selectedOptions.map((option) => (
        <span
            key={option.value}
            className={cn(
                'inline-flex min-w-0 shrink-0 items-center gap-0.5 rounded-sm bg-muted py-0.5 pr-0.5 pl-1.5 text-xs font-medium text-foreground',
                readonly && 'pr-1.5',
                oneLine && 'mr-1'
            )}
        >
            {option.label}
            {!readonly ? (
                <span
                    onClick={(e) => {
                        e.preventDefault();
                        select(option.value);
                    }}
                    className="flex items-center rounded-xs p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                    <X className="size-3" />
                </span>
            ) : null}
        </span>
    ));

    const renderValue = () => {
        if (!value?.length) {
            return (
                <span className="truncate text-muted-foreground/80">
                    {placeholder}
                </span>
            );
        }
        if (!multiple) {
            return (
                <span className="truncate">
                    {valueLabel ??
                        options.find((option) => option.value === value)?.label}
                </span>
            );
        }
        return oneLine ? <span className="truncate">{tags}</span> : tags;
    };

    return (
        <Popover open={isOpen} onOpenChange={setIsOpen} modal={modal}>
            <PopoverTrigger
                asChild
                tabIndex={disabled || readonly ? -1 : 0}
                onKeyDown={(e) => {
                    if (
                        !isOpen &&
                        !disabled &&
                        !readonly &&
                        (e.key === ' ' || e.key === 'Enter')
                    ) {
                        e.preventDefault();
                        setIsOpen(true);
                    }
                }}
            >
                <div
                    id={id}
                    role="combobox"
                    aria-label={ariaLabel ?? placeholder}
                    aria-expanded={isOpen}
                    aria-disabled={disabled}
                    aria-readonly={readonly}
                    className={cn(
                        'group/select-box flex min-h-9 cursor-pointer items-center justify-between gap-1 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs transition-[border-color,box-shadow] hover:border-muted-foreground/50 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-hidden data-[state=open]:border-ring',
                        (disabled || readonly) && 'pointer-events-none',
                        disabled && 'opacity-50',
                        className
                    )}
                >
                    <div
                        className={cn(
                            'flex min-w-0 flex-1 items-center',
                            multiple && !oneLine && 'flex-wrap gap-1'
                        )}
                    >
                        {renderValue()}
                    </div>
                    <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground/70 group-hover/select-box:text-foreground" />
                </div>
            </PopoverTrigger>
            <PopoverContent
                className={cn(
                    'w-fit min-w-(--radix-popover-trigger-width) p-0',
                    popoverClassName
                )}
                align="center"
                collisionPadding={8}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
            >
                <SelectBoxList
                    options={options}
                    value={value}
                    multiple={multiple}
                    onSelect={select}
                    {...listProps}
                />
                {footerButtons ? (
                    <div className="border-t">{footerButtons}</div>
                ) : null}
            </PopoverContent>
        </Popover>
    );
};
