import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import { getSQLExportTargets } from '../export-targets';

describe('getSQLExportTargets', () => {
    it.each(Object.values(DatabaseType))(
        'lists every target once with %s first',
        (databaseType) => {
            const targets = getSQLExportTargets(databaseType);

            expect(targets[0]).toBe(databaseType);
            expect([...targets].sort()).toEqual(
                Object.values(DatabaseType).sort()
            );
        }
    );
});
