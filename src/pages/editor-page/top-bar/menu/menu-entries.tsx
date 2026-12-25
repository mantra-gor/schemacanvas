import React from 'react';
import type { LucideIcon } from 'lucide-react';
import {
    DropdownMenuCheckboxItem,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuPortal,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import type { KeyboardShortcutAction } from '@/context/keyboard-shortcuts-context/keyboard-shortcuts';
import { keyboardShortcutsForOS } from '@/context/keyboard-shortcuts-context/keyboard-shortcuts';

interface MenuActionEntry {
    type: 'action';
    label: string;
    icon?: LucideIcon;
    onSelect: () => void;
    shortcut?: KeyboardShortcutAction;
    disabled?: boolean;
    destructive?: boolean;
}

/** The menu stays open, so that several of them can be changed in one go. */
interface MenuCheckboxEntry {
    type: 'checkbox';
    label: string;
    checked: boolean;
    onSelect: () => void;
}

interface MenuSubEntry {
    type: 'sub';
    label: string;
    icon?: LucideIcon;
    entries: MenuEntry[];
}

interface MenuLabelEntry {
    type: 'label';
    label: string;
}

interface MenuSeparatorEntry {
    type: 'separator';
}

export type MenuEntry =
    | MenuActionEntry
    | MenuCheckboxEntry
    | MenuSubEntry
    | MenuLabelEntry
    | MenuSeparatorEntry;

export interface MenuEntriesProps {
    entries: MenuEntry[];
}

const EntryIcon: React.FC<{ icon?: LucideIcon }> = ({ icon: Icon }) =>
    Icon ? <Icon className="size-4 opacity-70" /> : null;

export const MenuEntries: React.FC<MenuEntriesProps> = ({ entries }) =>
    entries.map((entry, index) => {
        switch (entry.type) {
            case 'separator':
                return <DropdownMenuSeparator key={`separator-${index}`} />;
            case 'label':
                return (
                    <DropdownMenuLabel key={`label-${entry.label}`}>
                        {entry.label}
                    </DropdownMenuLabel>
                );
            case 'checkbox':
                return (
                    <DropdownMenuCheckboxItem
                        key={entry.label}
                        checked={entry.checked}
                        onSelect={(event) => {
                            event.preventDefault();
                            entry.onSelect();
                        }}
                    >
                        {entry.label}
                    </DropdownMenuCheckboxItem>
                );
            case 'sub':
                return (
                    <DropdownMenuSub key={entry.label}>
                        <DropdownMenuSubTrigger>
                            <EntryIcon icon={entry.icon} />
                            <span className="flex-1">{entry.label}</span>
                        </DropdownMenuSubTrigger>
                        <DropdownMenuPortal>
                            <DropdownMenuSubContent
                                collisionPadding={8}
                                className="max-h-(--radix-dropdown-menu-content-available-height) min-w-48 overflow-y-auto"
                            >
                                <MenuEntries entries={entry.entries} />
                            </DropdownMenuSubContent>
                        </DropdownMenuPortal>
                    </DropdownMenuSub>
                );
            case 'action':
                return (
                    <DropdownMenuItem
                        key={entry.label}
                        disabled={entry.disabled}
                        onSelect={entry.onSelect}
                        className={
                            entry.destructive
                                ? 'text-danger focus:text-danger'
                                : undefined
                        }
                    >
                        <EntryIcon icon={entry.icon} />
                        {entry.label}
                        {entry.shortcut ? (
                            <DropdownMenuShortcut>
                                {
                                    keyboardShortcutsForOS[entry.shortcut]
                                        .keyCombinationLabel
                                }
                            </DropdownMenuShortcut>
                        ) : null}
                    </DropdownMenuItem>
                );
        }
    });
