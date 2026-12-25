import React from 'react';
import { Input } from '@/components/input/input';
import { Textarea } from '@/components/textarea/textarea';
import { useDraft } from './use-draft';

interface DraftProps {
    value: string;
    onCommit: (value: string) => void;
}

export type DraftInputProps = DraftProps &
    Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange' | 'onBlur'>;

export const DraftInput: React.FC<DraftInputProps> = ({
    value,
    onCommit,
    ...props
}) => {
    const { draft, onChange, onBlur } = useDraft(value, onCommit);

    return (
        <Input
            {...props}
            value={draft}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onBlur}
        />
    );
};

export type DraftTextareaProps = DraftProps &
    Omit<
        React.ComponentProps<typeof Textarea>,
        'value' | 'onChange' | 'onBlur'
    >;

export const DraftTextarea: React.FC<DraftTextareaProps> = ({
    value,
    onCommit,
    ...props
}) => {
    const { draft, onChange, onBlur } = useDraft(value, onCommit);

    return (
        <Textarea
            {...props}
            value={draft}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onBlur}
        />
    );
};
