/**
 * Normalize Oracle identifier (remove quotes, handle case)
 */
export function normalizeOracleIdentifier(identifier: string): string {
    if (!identifier) return '';

    // If quoted with double quotes, preserve case and remove quotes
    if (identifier.startsWith('"') && identifier.endsWith('"')) {
        return identifier.slice(1, -1);
    }

    // Unquoted identifiers in Oracle are case-insensitive
    // We preserve the original case for display purposes
    return identifier;
}
