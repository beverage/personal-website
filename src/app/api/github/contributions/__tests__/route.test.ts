import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../route'

const { profile, upstream } = vi.hoisted(() => ({
	profile: { githubUrl: 'https://github.com/example-user' },
	upstream: vi.fn(),
}))
vi.mock('@/lib/config', () => ({ config: profile }))

const rolling = {
	total: { lastYear: 5 },
	contributions: [
		{ date: '2026-11-09', count: 3, level: 4 },
		{ date: '2026-11-08', count: 2, level: 1 },
		{ date: '2026-11-10', count: 0, level: 0 },
	],
}

beforeEach(() => {
	vi.useFakeTimers()
	vi.setSystemTime(new Date('2026-11-09T12:00:00Z'))
	profile.githubUrl = 'https://github.com/example-user'
	upstream.mockReset()
	vi.stubGlobal('fetch', upstream)
})
afterEach(() => {
	vi.useRealTimers()
	vi.unstubAllGlobals()
})

describe('GitHub contributions API', () => {
	it('fetches only the rolling year, keeps its intensity levels, sorts days and caches the result', async () => {
		upstream.mockResolvedValue(Response.json(rolling))
		const response = await GET()
		expect(response.status).toBe(200)
		expect(response.headers.get('Cache-Control')).toContain('s-maxage=3600')
		expect(await response.json()).toEqual({
			profileUrl: 'https://github.com/example-user',
			contributions: [rolling.contributions[1], rolling.contributions[0]],
		})
		expect(upstream).toHaveBeenCalledTimes(1)
		expect(upstream).toHaveBeenCalledWith(
			'https://github-contributions-api.jogruber.de/v4/example-user?y=last',
			expect.objectContaining({ next: { revalidate: 3600 } }),
		)
	})
	it.each([
		'',
		'https://github.com/example-user/repository',
		'https://example.com/user',
	])('rejects a missing or invalid profile: %s', async url => {
		profile.githubUrl = url
		expect((await GET()).status).toBe(503)
		expect(upstream).not.toHaveBeenCalled()
	})
	it.each([
		{ error: 'Upstream failure' },
		{ contributions: [{ date: 'not-a-date', count: -1, level: 99 }] },
	])('does not cache malformed upstream data', async body => {
		upstream.mockResolvedValue(Response.json(body))
		const response = await GET()
		expect(response.status).toBe(502)
		expect(response.headers.get('Cache-Control')).toBeNull()
	})
	it('handles an upstream outage', async () => {
		upstream.mockResolvedValue(new Response(null, { status: 503 }))
		expect((await GET()).status).toBe(502)
	})
})
