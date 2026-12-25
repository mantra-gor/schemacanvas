import { expect, it } from 'vitest';
import packageJson from '../../../package.json';
import { APP_VERSION } from '../app-info';

it('shows the released version in the About dialog', () => {
    expect(APP_VERSION).toBe(packageJson.version);
});
