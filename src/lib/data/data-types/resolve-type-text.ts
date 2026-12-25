import { DatabaseType } from '@/lib/domain/database-type';
import {
    dataTypeMap,
    getPreferredSynonym,
    type DataType,
    type DataTypeData,
} from './data-types';

/** The part of a field that describes its type */
export interface ResolvedType {
    type: DataType;
    characterMaximumLength?: string;
    precision?: number;
    scale?: number;
}

/** `timestamp(3) with time zone` has two parts, the first with arguments */
interface TypePart {
    words: string;
    args?: string;
    brackets?: '()' | '<>';
}

interface TypeSizes {
    first: number | 'max';
    second?: number;
}

const MYSQL_FAMILY = [DatabaseType.MYSQL, DatabaseType.MARIADB];
const POSTGRES_FAMILY = [DatabaseType.POSTGRESQL, DatabaseType.COCKROACHDB];

const MYSQL_INTEGERS = ['tinyint', 'smallint', 'mediumint', 'int', 'bigint'];
const MYSQL_MODIFIERS = /(\s+(unsigned|signed|zerofill))+$/i;

const ARRAY_BRACKETS = /(\s*\[\d*\])+$/;
// Schemas that hold built-in and extension types
const SYSTEM_SCHEMA = /^(pg_catalog|public|sys|mdsys)\./i;

/** Databases whose users and extensions add types of their own */
const DATABASES_WITH_USER_TYPES = new Set([
    DatabaseType.POSTGRESQL,
    DatabaseType.COCKROACHDB,
    DatabaseType.SQL_SERVER,
    DatabaseType.ORACLE,
]);

export const supportsUserTypes = (databaseType: DatabaseType): boolean =>
    DATABASES_WITH_USER_TYPES.has(databaseType);

/** Whether two databases use the same type names */
export const sharesTypeNames = (a: DatabaseType, b: DatabaseType): boolean =>
    a === b ||
    [MYSQL_FAMILY, POSTGRES_FAMILY].some(
        (family) => family.includes(a) && family.includes(b)
    );

const typeNameToId = (name: string): string =>
    name.toLowerCase().trim().replace(/\s+/g, '_');

const splitTypeText = (text: string): TypePart[] => {
    const parts: TypePart[] = [];
    let part: TypePart = { words: '' };
    let depth = 0;
    let quote: string | undefined;
    let isEscaped = false;

    for (const char of text) {
        if (quote) {
            if (char === quote && !isEscaped) quote = undefined;
            isEscaped = char === '\\' && !isEscaped;
        } else if (/["'`]/.test(char)) {
            quote = char;
        } else if (char === '(' || char === '<') {
            depth++;
            if (depth === 1) {
                part.args = '';
                part.brackets = char === '(' ? '()' : '<>';
                continue;
            }
        } else if (char === ')' || char === '>') {
            depth--;
            if (depth === 0) {
                parts.push(part);
                part = { words: '' };
                continue;
            }
        }
        if (depth > 0) part.args += char;
        else part.words += char;
    }
    parts.push(part);

    return parts
        .map(({ words, args, brackets }) => ({
            words: words
                .replace(/["`[\]]/g, '')
                .replace(/\s+/g, ' ')
                .trim(),
            args: args?.trim(),
            brackets,
        }))
        .filter(({ words, args }) => words || args !== undefined);
};

const joinTypeParts = (parts: TypePart[]): string =>
    parts
        .map(({ words, args, brackets }) =>
            brackets ? `${words}${brackets[0]}${args}${brackets[1]}` : words
        )
        .join(' ');

const parseSizes = (args: string | undefined): TypeSizes | undefined => {
    if (args === undefined) return undefined;
    if (/^max$/i.test(args)) return { first: 'max' };
    const match = args.match(/^(\d+)\s*(?:,\s*(-?\d+))?$/);
    if (!match) return undefined;
    return {
        first: Number(match[1]),
        second: match[2] === undefined ? undefined : Number(match[2]),
    };
};

const findListedType = (
    name: string,
    databaseType: DatabaseType
): DataTypeData | undefined =>
    dataTypeMap[databaseType].find(
        (type) =>
            type.name.toLowerCase() === name.toLowerCase() ||
            type.id === typeNameToId(name)
    );

/**
 * Type names are case-insensitive, except in ClickHouse. Arguments keep their
 * case: they can be enum values or the field names of a STRUCT.
 */
const applyCase = (part: TypePart, databaseType: DatabaseType): TypePart => {
    if (databaseType === DatabaseType.CLICKHOUSE) return part;
    return {
        ...part,
        words:
            databaseType === DatabaseType.ORACLE
                ? part.words.toUpperCase()
                : part.words.toLowerCase(),
    };
};

/** Spellings that stand for another type, depending on their size */
const replaceEquivalent = (
    [part, ...rest]: TypePart[],
    databaseType: DatabaseType
): TypePart[] => {
    const name = part.words.toLowerCase();

    if (POSTGRES_FAMILY.includes(databaseType) && name === 'float') {
        const bits = parseSizes(part.args)?.first ?? 53;
        return [
            { words: Number(bits) <= 24 ? 'real' : 'double precision' },
            ...rest,
        ];
    }
    if (
        databaseType === DatabaseType.COCKROACHDB &&
        name === 'string' &&
        part.args
    ) {
        return [{ ...part, words: 'varchar' }, ...rest];
    }
    if (databaseType === DatabaseType.SQL_SERVER && name === 'sysname') {
        return [{ words: 'nvarchar', args: '128', brackets: '()' }, ...rest];
    }
    if (databaseType === DatabaseType.ORACLE) {
        const isDecimal = ['dec', 'decimal', 'numeric'].includes(name);
        if (isDecimal || name === 'number') {
            // Only NUMBER may go without a size; * is the highest precision
            const args = part.args ?? (isDecimal ? '38,0' : undefined);
            return [
                {
                    words: 'number',
                    args: args?.replace('*', '38'),
                    brackets: args ? '()' : undefined,
                },
                ...rest,
            ];
        }
    }
    return [part, ...rest];
};

/**
 * Reads a column type as a script or a database catalog writes it, e.g.
 * `character varying(80)`, into the form a field keeps: the database's own
 * type and the sizes that have a place in a field.
 *
 * What has no place of its own stays part of the type name, so `int unsigned`,
 * `datetime(3)` and `geometry(Point,4326)` are neither changed nor cut short.
 *
 * @param text - The type as written; array brackets are ignored
 * @param databaseType - The database of the diagram
 * @param writtenFor - The database the text comes from, when it differs
 */
export const resolveTypeText = (
    text: string,
    databaseType: DatabaseType,
    writtenFor: DatabaseType = databaseType
): ResolvedType => {
    const written = text.trim().replace(ARRAY_BRACKETS, '');
    if (!written) {
        // SQLite columns need no type and then store any value, like BLOB
        return {
            type:
                writtenFor === DatabaseType.SQLITE
                    ? { id: 'blob', name: 'blob' }
                    : { id: 'text', name: 'text' },
        };
    }

    const isMySQL = MYSQL_FAMILY.includes(writtenFor);
    const parts = splitTypeText(written);
    parts[0].words = parts[0].words.replace(SYSTEM_SCHEMA, '');

    let modifiers = '';
    if (isMySQL) {
        const last = parts[parts.length - 1];
        const match = ` ${last.words}`.match(MYSQL_MODIFIERS);
        if (match && !last.brackets) {
            // SIGNED is the default
            modifiers = match[0].toLowerCase().replace(/\s+signed\b/g, '');
            last.words = ` ${last.words}`.slice(0, -match[0].length).trim();
            if (!last.words) parts.pop();
        }
    }

    const typeParts = replaceEquivalent(parts, writtenFor);
    const name = typeParts.map(({ words }) => words).join(' ');
    const listed =
        findListedType(name, databaseType) ?? findListedType(name, writtenFor);
    const data =
        listed ??
        getPreferredSynonym(name.toLowerCase(), writtenFor) ??
        undefined;
    // `interval day to second` is still an interval
    const id =
        data?.id ??
        findListedType(name.split(' ')[0], databaseType)?.id ??
        typeNameToId(name);
    const withName = (typeName: string): DataType => ({
        id,
        name: `${typeName}${modifiers}`,
    });

    const groups = typeParts.filter(({ brackets }) => brackets);
    if (data && groups.length === 0) return { type: withName(data.name) };

    const sizes = groups.length === 1 ? parseSizes(groups[0].args) : undefined;
    if (data && sizes) {
        const { first, second } = sizes;
        const attributes = data.fieldAttributes;
        if (
            attributes?.hasCharMaxLength &&
            second === undefined &&
            (first !== 'max' || attributes.hasCharMaxLengthOption)
        ) {
            return {
                type: withName(data.name),
                characterMaximumLength: String(first),
            };
        }
        if (attributes?.precision && first !== 'max') {
            return {
                type: withName(data.name),
                precision: first,
                ...(second === undefined ? {} : { scale: second }),
            };
        }
        // The display width of an integer changes nothing, apart from
        // TINYINT(1), which stands for a boolean, and ZEROFILL
        if (
            isMySQL &&
            MYSQL_INTEGERS.includes(data.id) &&
            !(data.id === 'tinyint' && first === 1) &&
            !modifiers.includes('zerofill')
        ) {
            return { type: withName(data.name) };
        }
    }

    if (data && !listed && groups.length === 1) {
        // Another spelling: `timestamp(3) with time zone` is timestamptz(3)
        return {
            type: withName(joinTypeParts([{ ...groups[0], words: data.name }])),
        };
    }
    const isQuotedName = !data && /["`[]/.test(written.split(/[(<]/)[0]);
    return {
        type: withName(
            joinTypeParts(
                isQuotedName
                    ? typeParts
                    : typeParts.map((part) => applyCase(part, writtenFor))
            )
        ),
    };
};

/**
 * Reads a type that a person types in: anything the database has, with all
 * its details, or the name of a type that users or extensions can add.
 * Undefined while the text is unfinished or not a type.
 */
export const readTypedType = (
    text: string,
    databaseType: DatabaseType
): (ResolvedType & { isArray: boolean }) | undefined => {
    const plain = text.replace(/\\./g, '');
    const count = (char: string) => plain.split(char).length - 1;
    const isComplete =
        count('(') === count(')') &&
        count('<') === count('>') &&
        count("'") % 2 === 0;
    if (!isComplete || !/^[\w"[]/.test(text)) return undefined;

    const resolved = resolveTypeText(text, databaseType);
    const isKnown = dataTypeMap[databaseType].some(
        ({ id }) => id === resolved.type.id
    );
    const isUserType =
        supportsUserTypes(databaseType) &&
        /^[\w$]+(\.[\w$]+)?(\([\w ,-]*\))?$/.test(resolved.type.name);
    return isKnown || isUserType
        ? { ...resolved, isArray: ARRAY_BRACKETS.test(text.trim()) }
        : undefined;
};
