import React from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/button/button';

export interface DeleteButtonProps {
    label: string;
    onClick: () => void;
}

/** Deletes the item whose properties are shown above it. */
export const DeleteButton: React.FC<DeleteButtonProps> = ({
    label,
    onClick,
}) => (
    <Button
        variant="ghost"
        size="sm"
        className="self-start px-2 text-danger hover:text-danger max-md:h-10"
        onClick={onClick}
    >
        <Trash2 />
        {label}
    </Button>
);
