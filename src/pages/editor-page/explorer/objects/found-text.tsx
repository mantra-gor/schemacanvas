import React from 'react';

export interface FoundTextProps {
    text: string;
    search: string;
}

/** A text in which the part that the search found is marked. */
export const FoundText: React.FC<FoundTextProps> = ({ text, search }) => {
    const query = search.trim().toLowerCase();
    const start = query ? text.toLowerCase().indexOf(query) : -1;
    if (start === -1) return text;

    const end = start + query.length;
    return (
        <>
            {text.slice(0, start)}
            <mark className="rounded-xs bg-highlight/35 text-inherit">
                {text.slice(start, end)}
            </mark>
            {text.slice(end)}
        </>
    );
};
