import type { DataTypeData } from './data-types';

const numberAttributes: DataTypeData['fieldAttributes'] = {
    precision: { max: 38, min: 1, default: 38 },
    scale: { max: 37, min: 0, default: 0 },
};

export const snowflakeDataTypes: readonly DataTypeData[] = [
    // Level 1 - Most commonly used types
    {
        name: 'number',
        id: 'number',
        usageLevel: 1,
        fieldAttributes: numberAttributes,
    },
    {
        name: 'varchar',
        id: 'varchar',
        usageLevel: 1,
        fieldAttributes: { hasCharMaxLength: true, maxLength: 16777216 },
    },
    { name: 'boolean', id: 'boolean', usageLevel: 1 },
    { name: 'date', id: 'date', usageLevel: 1 },
    { name: 'timestamp_ntz', id: 'timestamp_ntz', usageLevel: 1 },
    { name: 'timestamp_tz', id: 'timestamp_tz', usageLevel: 1 },
    { name: 'variant', id: 'variant', usageLevel: 1 },

    // Level 2 - Second most common types
    { name: 'timestamp_ltz', id: 'timestamp_ltz', usageLevel: 2 },
    { name: 'float', id: 'float', usageLevel: 2 },
    { name: 'integer', id: 'integer', usageLevel: 2 },
    { name: 'array', id: 'array', usageLevel: 2 },
    { name: 'object', id: 'object', usageLevel: 2 },
    { name: 'time', id: 'time', usageLevel: 2 },
    {
        name: 'binary',
        id: 'binary',
        usageLevel: 2,
        fieldAttributes: { hasCharMaxLength: true, maxLength: 8388608 },
    },

    // Numeric synonyms
    { name: 'decimal', id: 'decimal', fieldAttributes: numberAttributes },
    { name: 'numeric', id: 'numeric', fieldAttributes: numberAttributes },
    { name: 'int', id: 'int' },
    { name: 'bigint', id: 'bigint' },
    { name: 'smallint', id: 'smallint' },
    { name: 'tinyint', id: 'tinyint' },
    { name: 'byteint', id: 'byteint' },
    { name: 'double', id: 'double' },
    { name: 'double precision', id: 'double_precision' },
    { name: 'real', id: 'real' },

    // String and binary synonyms
    { name: 'char', id: 'char', fieldAttributes: { hasCharMaxLength: true } },
    {
        name: 'string',
        id: 'string',
        fieldAttributes: { hasCharMaxLength: true },
    },
    { name: 'text', id: 'text', fieldAttributes: { hasCharMaxLength: true } },
    {
        name: 'varbinary',
        id: 'varbinary',
        fieldAttributes: { hasCharMaxLength: true },
    },

    // Date and time synonyms
    { name: 'datetime', id: 'datetime' },
    { name: 'timestamp', id: 'timestamp' },

    // Other types
    { name: 'geography', id: 'geography' },
    { name: 'geometry', id: 'geometry' },
    { name: 'vector', id: 'vector' },
] as const;
