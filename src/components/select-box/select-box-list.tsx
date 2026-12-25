import React, { useCallback, useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/command/command';
import { ScrollArea } from '@/components/scroll-area/scroll-area';
import { cn } from '@/lib/utils';
import type { SelectBoxOption, SelectBoxProps } from './select-box';

type SelectBoxListProps = Pick<
    SelectBoxProps,
    | 'options'
    | 'value'
    | 'multiple'
    | 'optionSuffix'
    | 'inputPlaceholder'
    | 'emptyPlaceholder'
    | 'commandOnMouseDown'
    | 'commandOnClick'
    | 'onSearchChange'
    | 'createOption'
> & {
    onSelect: (value: string, regexMatches?: string[]) => void;
};

const accepts = ({ regex }: SelectBoxOption, search: string) =>
    !!regex && new RegExp(regex).test(search);

/** The search field and the options. They exist only while the box is open. */
export const SelectBoxList: React.FC<SelectBoxListProps> = ({
    options: listedOptions,
    value,
    multiple,
    optionSuffix,
    inputPlaceholder,
    emptyPlaceholder,
    commandOnMouseDown,
    commandOnClick,
    onSearchChange,
    createOption,
    onSelect,
}) => {
    const { t } = useTranslation();
    const [searchTerm, setSearchTerm] = useState('');

    const createdOption = useMemo(() => {
        const search = searchTerm.trim();
        const isListed = listedOptions.some(
            (option) =>
                option.label.toLowerCase() === search.toLowerCase() ||
                accepts(option, search)
        );
        return search && !isListed ? createOption?.(search) : undefined;
    }, [createOption, listedOptions, searchTerm]);

    const options = useMemo(
        () =>
            createdOption ? [createdOption, ...listedOptions] : listedOptions,
        [createdOption, listedOptions]
    );

    // Options are keyed by value because labels can repeat, for example
    // the same table name in two schemas
    const optionsByValue = useMemo(
        () => new Map(options.map((option) => [option.value, option])),
        [options]
    );

    const filterOption = useCallback(
        (value: string, search: string) => {
            const option = optionsByValue.get(value);
            if (!option) return 0;
            if (option === createdOption) return 1;

            const searchLower = search.toLowerCase();
            return option.label.toLowerCase().includes(searchLower) ||
                option.description?.toLowerCase().includes(searchLower) ||
                accepts(option, search)
                ? 1
                : 0;
        },
        [optionsByValue, createdOption]
    );

    const groups = useMemo(() => {
        const groups = new Map<string | undefined, SelectBoxOption[]>();
        options.forEach((option) =>
            groups.set(option.group, [
                ...(groups.get(option.group) ?? []),
                option,
            ])
        );
        return [...groups];
    }, [options]);

    const search = (text: string) => {
        setSearchTerm(text);
        onSearchChange?.(text);
    };

    const renderOption = (option: SelectBoxOption) => {
        const isSelected = Array.isArray(value)
            ? value.includes(option.value)
            : value === option.value;
        const isTypedOut = accepts(option, searchTerm);
        const matches = option.extractRegex
            ? searchTerm.match(option.extractRegex)
            : undefined;

        return (
            <CommandItem
                key={option.value}
                value={option.value}
                onSelect={() =>
                    onSelect(
                        option.value,
                        matches?.map((match) => match?.toString())
                    )
                }
                onMouseDown={commandOnMouseDown}
                onClick={commandOnClick}
            >
                {multiple ? (
                    <span
                        className={cn(
                            'mr-2 flex size-4 shrink-0 items-center justify-center rounded-xs border',
                            isSelected
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-input'
                        )}
                    >
                        {isSelected ? <Check className="size-3" /> : null}
                    </span>
                ) : null}
                <span className="flex min-w-0 flex-1 items-center">
                    {option.icon ? (
                        <span className="mr-2 shrink-0">{option.icon}</span>
                    ) : null}
                    <span className="truncate">
                        {isTypedOut
                            ? searchTerm
                            : `${option.label}${optionSuffix?.(option) ?? ''}`}
                    </span>
                    {option.description ? (
                        <span className="ml-1.5 w-0 flex-1 truncate text-xs text-muted-foreground">
                            {option.description}
                        </span>
                    ) : null}
                </span>
                {!multiple && isSelected ? (
                    <Check className="ml-2 size-4 shrink-0 text-link" />
                ) : null}
            </CommandItem>
        );
    };

    return (
        <Command filter={filterOption}>
            <div className="relative">
                <CommandInput
                    value={searchTerm}
                    onValueChange={search}
                    placeholder={inputPlaceholder ?? t('select_box.search')}
                    className="h-9 pr-5"
                />
                {searchTerm ? (
                    <button
                        type="button"
                        aria-label={t('clear')}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                        onClick={() => search('')}
                    >
                        <X className="size-3.5" />
                    </button>
                ) : null}
            </div>
            <CommandEmpty>
                {emptyPlaceholder ?? t('select_box.no_results')}
            </CommandEmpty>
            <ScrollArea>
                <div className="max-h-64 w-full">
                    <CommandList className="max-h-fit w-full">
                        {groups.map(([name, groupOptions]) => (
                            <CommandGroup key={name ?? ''} heading={name}>
                                {groupOptions.map(renderOption)}
                            </CommandGroup>
                        ))}
                    </CommandList>
                </div>
            </ScrollArea>
        </Command>
    );
};
