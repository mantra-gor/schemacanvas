import { isDatabaseMetadata } from './metadata-types/database-metadata';

const withRealTypes = (json: string): string =>
    json
        .replace(/"precision": "null"/g, '"precision": null')
        .replace(/"nullable": "false"/g, '"nullable": false')
        .replace(/"nullable": "true"/g, '"nullable": true');

const applyCommonFixups = (json: string): string => {
    return withRealTypes(
        json
            .replace(/\r/g, '') // Strip carriage returns (invalid control char in JSON strings)
            .replace(/\n/g, '')
            // Strip terminal-output decoration characters (e.g. ClickHouse client's
            // ↴│↳ arrows and box-drawing chars that get included in copy-paste).
            .replace(/[\u2190-\u21FF\u2500-\u257F]/g, '')
            .replace(/,(\s*[\]}])/g, '$1') // Remove trailing commas (common JS-to-JSON mistake)
            .replace(/(\[)\s*,/g, '$1') // Remove leading commas in arrays (from NULL IFNULL templates)
    );
};

// Extract inner JSON from { "metadata_json_to_import": "..." } wrapper.
// The wrapper format has the inner JSON's quotes unescaped, making the outer
// object invalid. We find the inner { ... } using brace counting.
const extractMetadataWrapper = (payload: string): string | null => {
    const wrapperKey = 'metadata_json_to_import';
    if (!payload.includes(wrapperKey)) return null;

    const keyIdx = payload.indexOf(wrapperKey);
    const startIdx = payload.indexOf('{', keyIdx + wrapperKey.length);
    if (startIdx === -1) return null;

    let depth = 0;
    let inString = false;
    let escape = false;
    for (let i = startIdx; i < payload.length; i++) {
        const ch = payload[i];
        if (escape) {
            escape = false;
            continue;
        }
        if (ch === '\\') {
            escape = true;
            continue;
        }
        if (ch === '"') inString = !inString;
        if (inString) continue;
        if (ch === '{') depth++;
        else if (ch === '}') {
            depth--;
            if (depth === 0) return payload.slice(startIdx, i + 1);
        }
    }
    return null;
};

/** From the first { to the last } */
const objectIn = (text: string): string =>
    text
        .trim()
        .replace(/^[^{]*/, '')
        .replace(/}[^}]*$/, '}');

/**
 * Last resort for text that no client should have produced. The text can be
 * megabytes long, so no pattern here may search on past the end of a value.
 */
const repairMetadataJson = (metadataJson: string): string => {
    // Replace problematic array default values with null
    metadataJson = metadataJson.replace(
        /"default": "?'?\[[^\]]{0,2000}\]'?"?(\\")?(,|\})/g,
        '"default": null$2'
    );

    // Generic fix for all default values that end in '\"
    metadataJson = metadataJson.replace(
        /"default":\s*"((?:[^"\\]|\\.)*?)'\\"(,|\})/g,
        `"default": "$1'"$2`
    );

    // Try minimal cleanup first — this preserves valid JSON escaping (e.g. \" in
    // string values like Snowflake clustering keys with quoted identifiers).
    // The destructive \" → " replacement below would break these.
    const minimalCleaned = applyCommonFixups(objectIn(metadataJson));

    try {
        JSON.parse(minimalCleaned);
        return minimalCleaned;
    } catch {
        // Not valid JSON as-is, try other formats below
    }

    // Try CSV unwrap — Snowflake Snowsight CSV exports wrap the JSON in quotes
    // and escape all internal " as "". Unwrapping "" → " produces valid JSON
    // while preserving legitimate \" escaping (e.g. clustering keys).
    const csvUnwrapped = applyCommonFixups(
        objectIn(metadataJson).replace(/""/g, '"')
    );

    try {
        JSON.parse(csvUnwrapped);
        return csvUnwrapped;
    } catch {
        // Not CSV format, try wrapper extraction
    }

    // Try metadata_json_to_import wrapper extraction — some users paste the
    // result wrapped in `[{"metadata_json_to_import": "{...inner json...}"}]`
    // where the inner JSON's quotes are not escaped, making the outer object
    // invalid. Extract the inner object directly via brace counting.
    const innerJson = extractMetadataWrapper(metadataJson);
    if (innerJson) {
        const innerCleaned = applyCommonFixups(innerJson);
        try {
            JSON.parse(innerCleaned);
            return innerCleaned;
        } catch {
            // Inner JSON also broken, fall through
        }
    }

    // Unescape the text of stringified JSON
    const unescaped = metadataJson
        .replace(/\\[ntr]/g, '')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\');

    return applyCommonFixups(
        objectIn(unescaped)
            .replace(/: ""([^"]*)""/g, ': "$1"') // Convert : ""value"" to : "value" (handles values with any content)
            .replace(/:""([^"]*)""/g, ':"$1"') // Convert :""value"" to :"value" (no space variant)
            .replace(/""(\w+)""/g, '"$1"') // Convert ""key"" to "key"
            .replace(/""""/g, '""') // Remove Quadruple quotes from keys
            .replace(/"""([^",}]+)"""/g, '"$1"') // Remove tripple quotes from keys
            .replace(/""([^",}]+)""/g, '"$1"') // Remove double quotes from keys

            // Handle cases like '"{}"'::json and nextval('"User_id_seq"'), but
            // not the end of one value and the start of the next one: 'a'", "'b'
            .replace(
                /'("(?!\s*[,:}\]])[^'\n]*")'/g,
                (_, quoted: string) => `'${quoted.replace(/"/g, '\\"')}'`
            )

            // Handle cases like 'CHAT'::"CustomType"
            .replace(/'([^']+)'::"([^"]+)"/g, `'$1'::\\"$2\\"`)
    );
};

/** The metadata, however a client wraps it: [{"metadata_json_to_import": …}] */
const findMetadata = (value: unknown): object | undefined => {
    if (typeof value === 'string') {
        if (!/^\s*[[{]/.test(value)) return undefined;
        try {
            return findMetadata(JSON.parse(value));
        } catch {
            return undefined;
        }
    }
    if (typeof value !== 'object' || value === null) return undefined;
    if ('tables' in value) return value;
    for (const item of Object.values(value)) {
        const found = findMetadata(item);
        if (found) return found;
    }
    return undefined;
};

/** The ways in which clients write the text of a value */
const READINGS: ((text: string) => string)[] = [
    // SQL*Plus breaks long lines anywhere, also inside a value
    (text) => text.replace(/[\r\n]/g, ''),
    // The mysql and ClickHouse clients put a backslash before backslashes,
    // quotes and line breaks. In the JSON these are only between values.
    (text) =>
        text.replace(/\\(.)/g, (_, char) => (/\w/.test(char) ? '' : char)),
    // A cell of a CSV file doubles the quotes
    (text) => text.replace(/""/g, '"'),
    // Text inside another JSON text escapes everything once more
    (text) => JSON.parse(`"${text}"`),
];

const readMetadataJson = (text: string): string | undefined => {
    for (const read of READINGS) {
        try {
            const json = read(text);
            const parsed: unknown = JSON.parse(json);
            if (typeof parsed === 'string') return readMetadataJson(parsed);
            const metadata = findMetadata(parsed);
            return metadata && metadata !== parsed
                ? JSON.stringify(metadata)
                : withRealTypes(json.replace(/[\r\n]/g, ''));
        } catch {
            // Not written this way
        }
    }
    return undefined;
};

/**
 * Takes the metadata out of what was copied from a database client. A valid
 * result stays as it is; only text that is not JSON gets repaired.
 */
export const fixMetadataJson = (metadataJson: string): string => {
    return (
        readMetadataJson(metadataJson.trim()) ??
        readMetadataJson(objectIn(metadataJson)) ??
        repairMetadataJson(metadataJson)
    );
};

export const isStringMetadataJson = (metadataJsonString: string): boolean => {
    let result = false;
    try {
        const parsedResult = JSON.parse(metadataJsonString);

        result = isDatabaseMetadata(parsedResult);
    } catch {
        result = false;
    }

    return result;
};

export const minimizeQuery = (query: string) => {
    if (!query) return '';

    // Split into lines, trim leading spaces from each line, then rejoin
    return query
        .split('\n')
        .map((line) => line.replace(/^\s+/, '')) // Remove only leading spaces
        .join('\n');
};
