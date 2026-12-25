import { z } from 'zod';
import {
    dataTypeSchema,
    findDataTypeDataById,
    supportsArrayDataType,
    type DataType,
} from '../data/data-types/data-types';
import { DatabaseType } from './database-type';

export interface DBField {
    id: string;
    name: string;
    type: DataType;
    primaryKey: boolean;
    unique: boolean;
    nullable: boolean;
    increment?: boolean | null;
    isArray?: boolean | null;
    createdAt: number;
    characterMaximumLength?: string | null;
    precision?: number | null;
    scale?: number | null;
    default?: string | null;
    collation?: string | null;
    comments?: string | null;
    check?: string | null;
}

export const dbFieldSchema: z.ZodType<DBField> = z.object({
    id: z.string(),
    name: z.string(),
    type: dataTypeSchema,
    primaryKey: z.boolean(),
    unique: z.boolean(),
    nullable: z.boolean(),
    increment: z.boolean().or(z.null()).optional(),
    isArray: z.boolean().or(z.null()).optional(),
    createdAt: z.number(),
    characterMaximumLength: z.string().or(z.null()).optional(),
    precision: z.number().or(z.null()).optional(),
    scale: z.number().or(z.null()).optional(),
    default: z.string().or(z.null()).optional(),
    collation: z.string().or(z.null()).optional(),
    comments: z.string().or(z.null()).optional(),
    check: z.string().or(z.null()).optional(),
});

export const generateDBFieldSuffix = (
    field: DBField,
    {
        databaseType,
        forceExtended = false,
        typeId,
    }: {
        databaseType?: DatabaseType;
        forceExtended?: boolean;
        typeId?: string;
    } = {}
): string => {
    let suffix = '';

    if (databaseType && forceExtended && typeId) {
        suffix = generateExtendedSuffix(field, databaseType, typeId);
    } else {
        suffix = generateStandardSuffix(field);
    }

    // Add array notation if field is an array
    if (
        field.isArray &&
        supportsArrayDataType(
            typeId ?? field.type.id,
            databaseType ?? DatabaseType.GENERIC
        )
    ) {
        suffix += '[]';
    }

    return suffix;
};

/** The whole type as text: `decimal(10, 2) unsigned`, `varchar(80)[]` */
export const getFieldTypeText = (
    field: DBField,
    databaseType: DatabaseType
): string => {
    const [, name, modifiers] = field.type.name.match(
        /^(.*?)((?: unsigned| zerofill)*)$/i
    )!;
    return `${name}${generateDBFieldSuffix(field, { databaseType })}${modifiers}`;
};

/**
 * The name of a type for places with little room: only its first word, so
 * `double` for `double precision`, and on request without `(3, 'UTC')`.
 */
export const getShortTypeName = (
    name: string,
    { withArguments }: { withArguments: boolean }
): string => {
    let depth = 0;
    let short = '';
    for (const char of name) {
        if (char === ' ' && depth === 0) break;
        if (char === '(') depth++;
        if (depth === 0 || withArguments) short += char;
        if (char === ')') depth--;
    }
    return short;
};

const generateExtendedSuffix = (
    field: DBField,
    databaseType: DatabaseType,
    typeId: string
): string => {
    const type = findDataTypeDataById(typeId, databaseType);

    if (!type?.fieldAttributes) {
        return '';
    }

    const { fieldAttributes } = type;

    // Character maximum length types (e.g., VARCHAR)
    if (fieldAttributes.hasCharMaxLength) {
        const maxLength = field.characterMaximumLength ?? 'n';
        return `(${maxLength})`;
    }

    // Precision and scale types (e.g., DECIMAL)
    if (fieldAttributes.precision && fieldAttributes.scale) {
        return formatPrecisionAndScale(field.precision, field.scale, '(p, s)');
    }

    // Precision only types (e.g., FLOAT)
    if (fieldAttributes.precision) {
        const precision = field.precision ?? 'p';
        return `(${precision})`;
    }

    return '';
};

const generateStandardSuffix = (field: DBField): string => {
    // Character maximum length
    if (field.characterMaximumLength) {
        return `(${field.characterMaximumLength})`;
    }

    return formatPrecisionAndScale(field.precision, field.scale, '');
};

const formatPrecisionAndScale = (
    precision: number | null | undefined,
    scale: number | null | undefined,
    fallback: string
): string => {
    if (precision && scale) {
        return `(${precision}, ${scale})`;
    }

    if (precision) {
        return `(${precision})`;
    }

    return fallback;
};
