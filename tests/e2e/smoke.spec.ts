import { expect, test } from '@playwright/test'

import en from '../../src/locales/en.json'
import fr from '../../src/locales/fr.json'

test('home page renders the hero', async ({ page }) => {
	await page.goto('/')

	await expect(page).toHaveTitle(/Alex Beverage/)
	await expect(page.getByText(en.hero.description)).toBeVisible()
})

test('language toggle switches the hero to French', async ({ page }) => {
	await page.goto('/')

	await page.getByRole('button', { name: 'Switch to French' }).click()

	await expect(page.getByText(fr.hero.description)).toBeVisible()
})

test('projects view lists hackathon results with repository links', async ({
	page,
}) => {
	await page.goto('/')

	await page.getByRole('button', { name: en.hero.exploreProjects }).click()

	const hackathons = en.projects.hackathons
	await expect(
		page.getByRole('heading', { name: hackathons.title }),
	).toBeVisible()
	for (const entry of Object.values(hackathons.entries)) {
		await expect(
			page.getByRole('link', {
				name: `${entry.title} — ${hackathons.repositoryLabel}`,
			}),
		).toHaveAttribute('href', /^https:\/\/github\.com\/beverage\//)
	}
})

test('CV is served as a PDF', async ({ request }) => {
	const response = await request.get('/cv/alex-beverage-cv.pdf')

	expect(response.status()).toBe(200)
	expect(response.headers()['content-type']).toContain('application/pdf')
	expect((await response.body()).subarray(0, 5).toString()).toBe('%PDF-')
})
