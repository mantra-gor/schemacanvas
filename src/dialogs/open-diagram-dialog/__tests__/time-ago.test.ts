import { describe, expect, it } from 'vitest';
import { timeAgo } from '../time-ago';

const now = new Date('2026-06-15T12:00:00Z');
const ago = (time: string, language = 'en') =>
    timeAgo(new Date(time), language, now);

describe('timeAgo', () => {
    it('uses the largest unit that fits', () => {
        expect(ago('2026-06-15T11:59:30Z')).toBe('now');
        expect(ago('2026-06-15T11:58:30Z')).toBe('1 minute ago');
        expect(ago('2026-06-15T09:01:00Z')).toBe('2 hours ago');
        expect(ago('2026-06-14T11:00:00Z')).toBe('yesterday');
        expect(ago('2026-06-01T12:00:00Z')).toBe('2 weeks ago');
        expect(ago('2026-03-01T12:00:00Z')).toBe('3 months ago');
        expect(ago('2024-06-01T12:00:00Z')).toBe('2 years ago');
    });

    it('speaks the language of the app', () => {
        expect(ago('2026-06-15T09:00:00Z', 'de')).toBe('vor 3 Stunden');
        expect(ago('2026-06-15T09:00:00Z', 'pt_BR')).toBe('há 3 horas');
    });
});
