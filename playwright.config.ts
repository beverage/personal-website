import { defineConfig, devices } from '@playwright/test'

const PORT = Number(process.env.E2E_PORT ?? 3100)

export default defineConfig({
	testDir: './tests/e2e',
	testMatch: '**/*.spec.ts',
	/* Only run E2E files under tests/e2e so unit tests in src/** are ignored */
	reporter: process.env.CI
		? [['github'], ['html', { open: 'never' }]]
		: [['html', { open: 'never' }]],
	retries: process.env.CI ? 1 : 0,
	use: {
		baseURL: process.env.BASE_URL || `http://localhost:${PORT}`,
		trace: 'on-first-retry',
		screenshot: 'only-on-failure',
		video: 'retain-on-failure',
	},
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	/* Start the app unless BASE_URL points at an already-running site.
	 * CI runs the production build; locally a dev server is enough. */
	webServer: process.env.BASE_URL
		? undefined
		: {
				command: process.env.CI
					? `npm run build && npm run start -- -p ${PORT}`
					: `npm run dev -- -p ${PORT}`,
				url: `http://localhost:${PORT}`,
				reuseExistingServer: !process.env.CI,
				timeout: 180_000,
			},
	/* In CI, fail on test.only */
	forbidOnly: !!process.env.CI,
})
