import { LanguageProvider } from '@/contexts/LanguageContext'
import type { GitHubContributionsResponse } from '@/types/github'
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { Props as CalendarProps } from 'react-activity-calendar'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GitHubContributions } from '../GitHubContributions'

vi.mock('react-activity-calendar', () => ({
	ActivityCalendar: ({ data, renderBlock }: CalendarProps) => (
		<svg>
			{data.map(day => (
				<g key={day.date}>{renderBlock?.(<rect />, day)}</g>
			))}
		</svg>
	),
}))

const fixture: GitHubContributionsResponse = {
	profileUrl: 'https://github.com/example-user',
	contributions: [
		{ date: '2026-11-08', count: 1, level: 1 },
		{ date: '2026-11-09', count: 4, level: 3 },
	],
}
const fetchMock = vi.fn()
beforeEach(() => {
	localStorage.clear()
	fetchMock.mockReset()
	vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())
const tracker = (active = true) => (
	<LanguageProvider>
		<GitHubContributions active={active} />
	</LanguageProvider>
)
const renderTracker = (active = true) => render(tracker(active))

describe('GitHubContributions', () => {
	it('loads activity and provides one keyboard entry point with dated GitHub links', async () => {
		fetchMock.mockResolvedValue(Response.json(fixture))
		renderTracker()
		expect(
			await screen.findByText('5 contributions in the past year'),
		).toBeInTheDocument()
		const first = screen.getByRole('link', {
			name: /1 contribution on November 8/,
		})
		const latest = screen.getByRole('link', {
			name: /4 contributions on November 9/,
		})
		expect(first).toHaveAttribute('tabindex', '-1')
		expect(latest).toHaveAttribute('tabindex', '0')
		expect(latest).toHaveAttribute(
			'href',
			`${fixture.profileUrl}?tab=overview&from=2026-11-09&to=2026-11-09`,
		)
		fireEvent.focus(latest)
		expect(
			screen.getByText('4 contributions on November 9, 2026'),
		).toBeInTheDocument()
	})
	it('shows only the past year and reuses its data after returning to the overview', async () => {
		fetchMock.mockImplementation(() => Promise.resolve(Response.json(fixture)))
		const { rerender } = renderTracker()
		await screen.findByText('5 contributions in the past year')
		expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
		expect(screen.queryByText(/Explore a day/)).not.toBeInTheDocument()
		expect(fetchMock).toHaveBeenCalledWith(
			'/api/github/contributions',
			expect.anything(),
		)
		rerender(tracker(false))
		rerender(tracker(true))
		await screen.findByText('5 contributions in the past year')
		expect(fetchMock).toHaveBeenCalledTimes(1)
	})
	it('does not fetch or expose interactive content when its carousel screen is inactive', () => {
		const { container } = renderTracker(false)
		expect(fetchMock).not.toHaveBeenCalled()
		expect(container.querySelector('section')).toHaveAttribute('inert')
	})
	it('offers a working retry after a failed request', async () => {
		fetchMock
			.mockResolvedValueOnce(new Response(null, { status: 502 }))
			.mockResolvedValueOnce(Response.json(fixture))
		renderTracker()
		fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
		expect(
			await screen.findByText('5 contributions in the past year'),
		).toBeInTheDocument()
	})
	it('ignores an aborted response after leaving and reopening the overview', async () => {
		let resolveOld: (value: Response) => void = () => {}
		fetchMock
			.mockImplementationOnce(
				() =>
					new Promise(resolve => {
						resolveOld = resolve
					}),
			)
			.mockResolvedValueOnce(
				Response.json({
					...fixture,
					contributions: [{ date: '2026-11-09', count: 9, level: 1 }],
				}),
			)
		const { rerender } = renderTracker()
		rerender(tracker(false))
		rerender(tracker(true))
		await screen.findByText('9 contributions in the past year')
		await act(async () => resolveOld(Response.json(fixture)))
		expect(
			screen.getByText('9 contributions in the past year'),
		).toBeInTheDocument()
	})
})
