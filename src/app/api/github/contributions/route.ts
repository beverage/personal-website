import { config } from '@/lib/config'
import type { GitHubContributionsResponse } from '@/types/github'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const ContributionData = z.object({
	contributions: z
		.array(
			z.object({
				date: z.iso.date(),
				count: z.number().int().nonnegative(),
				level: z.number().int().min(0).max(4),
			}),
		)
		.min(1),
})

async function fetchContributions(username: string) {
	const response = await fetch(
		`https://github-contributions-api.jogruber.de/v4/${username}?y=last`,
		{ next: { revalidate: 3600 }, signal: AbortSignal.timeout(15_000) },
	)
	if (!response.ok) throw new Error('Contribution service unavailable')
	return ContributionData.parse(await response.json())
}

export async function GET() {
	const profile = config.githubUrl ? new URL(config.githubUrl) : null
	const username = profile?.pathname.replace(/^\/|\/$/g, '')
	if (
		profile?.hostname !== 'github.com' ||
		!username ||
		!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(username)
	) {
		return NextResponse.json(
			{ error: 'GitHub profile unavailable' },
			{ status: 503 },
		)
	}
	try {
		const rolling = await fetchContributions(username)
		const today = new Date().toISOString().slice(0, 10)
		const contributions = rolling.contributions
			.filter(day => day.date <= today)
			.sort((a, b) => a.date.localeCompare(b.date))
		const data: GitHubContributionsResponse = {
			profileUrl: `${profile.origin}/${username}`,
			contributions,
		}
		return NextResponse.json(data, {
			headers: {
				'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
			},
		})
	} catch {
		return NextResponse.json(
			{ error: 'Contributions unavailable' },
			{ status: 502 },
		)
	}
}
