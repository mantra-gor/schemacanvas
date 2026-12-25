import type { DataTypeData } from './data-types';

export const bigqueryDataTypes: readonly DataTypeData[] = [
    // Level 1 - Most commonly used types
    {
        name: 'string',
        id: 'string',
        usageLevel: 1,
        fieldAttributes: { hasCharMaxLength: true },
    },
    { name: 'int64', id: 'int64', usageLevel: 1 },
    { name: 'float64', id: 'float64', usageLevel: 1 },
    { name: 'bool', id: 'bool', usageLevel: 1 },
    { name: 'timestamp', id: 'timestamp', usageLevel: 1 },
    { name: 'date', id: 'date', usageLevel: 1 },

    // Level 2 - Second most common types
    {
        name: 'numeric',
        id: 'numeric',
        usageLevel: 2,
        fieldAttributes: {
            precision: { max: 38, min: 1, default: 38 },
            scale: { max: 9, min: 0, default: 9 },
        },
    },
    { name: 'datetime', id: 'datetime', usageLevel: 2 },
    { name: 'json', id: 'json', usageLevel: 2 },
    { name: 'struct', id: 'struct', usageLevel: 2 },

    // Less common types
    {
        name: 'bignumeric',
        id: 'bignumeric',
        fieldAttributes: {
            precision: { max: 76, min: 1, default: 76 },
            scale: { max: 38, min: 0, default: 38 },
        },
    },
    {
        name: 'bytes',
        id: 'bytes',
        fieldAttributes: { hasCharMaxLength: true },
    },
    { name: 'time', id: 'time' },
    { name: 'geography', id: 'geography' },
    { name: 'interval', id: 'interval' },
    { name: 'range', id: 'range' },
] as const;
