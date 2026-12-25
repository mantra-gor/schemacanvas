import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Plus } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import { LineButton } from './line-button';

export interface AddChoice {
    icon: LucideIcon;
    label: string;
    add: () => unknown;
}

export interface AddButtonProps {
    /** At least one. With more than one, the button opens a menu. */
    choices: AddChoice[];
    onChoose: (choice: AddChoice) => void;
}

/** The plus sign of a section. */
export const AddButton: React.FC<AddButtonProps> = ({ choices, onChoose }) => {
    const [first] = choices;

    if (choices.length === 1) {
        return (
            <LineButton
                icon={Plus}
                label={first.label}
                onClick={() => onChoose(first)}
            />
        );
    }
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <LineButton icon={Plus} label={first.label} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {choices.map((choice) => (
                    <DropdownMenuItem
                        key={choice.label}
                        onSelect={() => onChoose(choice)}
                    >
                        <choice.icon className="size-4 opacity-70" />
                        {choice.label}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
};
