import { defineConfig } from '@playwright/test';

// The tests run against the built package: `npm run build` first. Every test
// starts a server of its own (e2e/support.ts).
export default defineConfig({
    testDir: './e2e',
    timeout: 60_000,
    expect: { timeout: 10_000 },
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: [['list']],
    use: {
        browserName: 'chromium',
        viewport: { width: 1500, height: 900 },
        locale: 'en-US',
        colorScheme: 'light',
        permissions: ['clipboard-read', 'clipboard-write'],
        actionTimeout: 10_000,
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
        launchOptions: {
            // For a computer with another Chromium than the one that
            // `npx playwright install chromium` would download
            executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
            // SchemaCanvas works offline, so its tests have to as well
            args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'],
        },
    },
});
