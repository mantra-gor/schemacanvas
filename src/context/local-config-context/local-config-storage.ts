// localStorage throws when the browser blocks site data, and may hold values
// written by anything on the same origin. The app of the user is on the same
// origin, so every key has a prefix.
const PREFIX = 'schemacanvas:';

export const readLocalConfig = <T extends string>(
    key: string,
    allowedValues: readonly T[],
    defaultValue: T
): T => {
    try {
        const stored = localStorage.getItem(PREFIX + key) as T | null;
        return stored && allowedValues.includes(stored) ? stored : defaultValue;
    } catch {
        return defaultValue;
    }
};

export const readLocalNumber = (
    key: string,
    min: number,
    max: number,
    defaultValue: number
): number => {
    try {
        const stored = Number(localStorage.getItem(PREFIX + key) ?? NaN);
        return stored >= min && stored <= max ? stored : defaultValue;
    } catch {
        return defaultValue;
    }
};

export const writeLocalConfig = (key: string, value: string): void => {
    try {
        localStorage.setItem(PREFIX + key, value);
    } catch {
        // The setting applies until the page is closed.
    }
};
