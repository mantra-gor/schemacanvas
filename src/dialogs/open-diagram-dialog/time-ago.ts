const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 365 * DAY],
    ['month', 30 * DAY],
    ['week', 7 * DAY],
    ['day', DAY],
    ['hour', HOUR],
    ['minute', MINUTE],
];

/** "3 hours ago", in one of the languages of the app ("pt_BR"). */
export const timeAgo = (
    date: Date,
    language: string,
    now = new Date()
): string => {
    const seconds = (date.getTime() - now.getTime()) / 1000;
    const [unit, length] = UNITS.find(
        ([, length]) => Math.abs(seconds) >= length
    ) ?? ['second', Infinity];

    return new Intl.RelativeTimeFormat(language.replace('_', '-'), {
        numeric: 'auto',
    }).format(Math.trunc(seconds / length), unit);
};
