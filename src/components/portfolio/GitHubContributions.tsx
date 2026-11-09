'use client'

import { useTranslation } from '@/hooks/useTranslation'
import type {
	ContributionDay,
	GitHubContributionsResponse,
} from '@/types/github'
import { ArrowUpRight, Github } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { ActivityCalendar } from 'react-activity-calendar'
import './github-contributions.css'

export function GitHubContributions({ active = true }: { active?: boolean }) {
	const { t, language } = useTranslation()
	const copy = t.githubContributions
	const headingId = useId()
	const [data, setData] = useState<GitHubContributionsResponse | null>(null)
	const [error, setError] = useState(false)
	const [retry, setRetry] = useState(0)
	const [focusedDate, setFocusedDate] = useState<string | null>(null)
	const [selectedDay, setSelectedDay] = useState<ContributionDay | null>(null)
	const cache = useRef<GitHubContributionsResponse | null>(null)
	const scrollRef = useRef<HTMLDivElement>(null)

	useEffect(() => {
		if (!active) return
		const controller = new AbortController()
		setError(false)
		setSelectedDay(null)
		setFocusedDate(null)
		const cached = cache.current
		setData(cached ?? null)
		if (cached) return
		fetch('/api/github/contributions', {
			signal: controller.signal,
		})
			.then(async response => {
				if (!response.ok) throw new Error('Unavailable')
				return response.json() as Promise<GitHubContributionsResponse>
			})
			.then(result => {
				if (controller.signal.aborted) return
				cache.current = result
				setData(result)
			})
			.catch(() => {
				if (!controller.signal.aborted) setError(true)
			})
		return () => controller.abort()
	}, [active, retry])

	useEffect(() => {
		// Start narrow screens at the most recent activity; older months remain
		// reachable by horizontal scrolling or the calendar's arrow keys.
		if (!data) return
		const scroller = scrollRef.current?.querySelector<HTMLElement>(
			'.react-activity-calendar__scroll-container',
		)
		if (!scroller) return
		const showRecent = () => {
			scroller.scrollLeft = scroller.scrollWidth
		}
		showRecent()
		const observer = new ResizeObserver(showRecent)
		observer.observe(scroller)
		return () => observer.disconnect()
	}, [data])

	const formatDay = (day: ContributionDay) => {
		const count = day.count.toLocaleString(language)
		const date = new Intl.DateTimeFormat(language, {
			day: 'numeric',
			month: 'long',
			year: 'numeric',
			timeZone: 'UTC',
		}).format(new Date(`${day.date}T00:00:00Z`))
		return (day.count === 1 ? copy.daySingular : copy.dayPlural)
			.replace('{{count}}', count)
			.replace('{{date}}', date)
	}

	const moveFocus = (event: KeyboardEvent<HTMLAnchorElement>, date: string) => {
		if (!data) return
		const index = data.contributions.findIndex(day => day.date === date)
		const offsets: Record<string, number> = {
			ArrowLeft: -7,
			ArrowRight: 7,
			ArrowUp: -1,
			ArrowDown: 1,
		}
		let next = index
		if (event.key in offsets) next += offsets[event.key]
		else if (event.key === 'Home') next = 0
		else if (event.key === 'End') next = data.contributions.length - 1
		else return
		event.preventDefault()
		event.stopPropagation()
		const day =
			data.contributions[
				Math.max(0, Math.min(next, data.contributions.length - 1))
			]
		setFocusedDate(day.date)
		event.currentTarget
			.closest('svg')
			?.querySelector<SVGAElement>(`a[data-date="${day.date}"]`)
			?.focus()
	}

	const total =
		data?.contributions.reduce((sum, day) => sum + day.count, 0) ?? 0
	const summary = copy.totalLastYear.replace(
		'{{count}}',
		total.toLocaleString(language),
	)

	return (
		<section
			aria-labelledby={headingId}
			inert={!active}
			className="github-contributions mx-auto mt-6 w-full max-w-3xl rounded-xl border border-cyan-400/20 bg-black/60 p-4 text-left sm:mt-8 sm:p-5"
			onWheel={event => event.stopPropagation()}
		>
			<div className="github-contributions-header mb-5">
				<h2
					id={headingId}
					className="flex items-center gap-2 text-sm font-medium text-white/90"
				>
					<Github size={16} className="text-cyan-300" aria-hidden="true" />
					{copy.title}
				</h2>
			</div>
			{error ? (
				<div
					className="flex min-h-40 flex-col items-start justify-center gap-3 text-sm text-white/80"
					role="status"
				>
					<p>{copy.error}</p>
					<button
						onClick={() => setRetry(value => value + 1)}
						className="min-h-9 rounded-md border border-cyan-400/40 px-3 text-cyan-200 hover:bg-cyan-400/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
					>
						{copy.retry}
					</button>
				</div>
			) : !data ? (
				<div
					className="flex min-h-40 items-center text-sm text-white/70"
					role="status"
				>
					{copy.loading}
				</div>
			) : data.contributions.length === 0 ? (
				<p className="min-h-40 text-sm text-white/70" role="status">
					{copy.empty}
				</p>
			) : (
				<>
					<div
						ref={scrollRef}
						className="github-contributions-scroll overflow-x-auto pb-2"
					>
						<ActivityCalendar
							data={data.contributions}
							colorScheme="dark"
							blockSize={10}
							blockMargin={3}
							blockRadius={2}
							fontSize={12}
							theme={{
								dark: ['#15252c', '#164e63', '#0e7490', '#06b6d4', '#67e8f9'],
							}}
							showTotalCount={false}
							showColorLegend={false}
							labels={{ months: copy.months }}
							tooltips={{ activity: { text: formatDay, hoverRestMs: 80 } }}
							renderBlock={(block, day) => (
								<a
									href={`${data.profileUrl}?tab=overview&from=${day.date}&to=${day.date}`}
									target="_blank"
									rel="noopener noreferrer"
									data-date={day.date}
									aria-label={`${formatDay(day)}. ${copy.viewDay}`}
									tabIndex={
										day.date ===
										(focusedDate ?? data.contributions.at(-1)?.date)
											? 0
											: -1
									}
									onFocus={() => {
										setFocusedDate(day.date)
										setSelectedDay(day)
									}}
									onBlur={() => setSelectedDay(null)}
									onKeyDownCapture={event => moveFocus(event, day.date)}
								>
									{block}
								</a>
							)}
						/>
					</div>
					<div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-white/80">
						<p>{selectedDay ? formatDay(selectedDay) : summary}</p>
						<a
							href={data.profileUrl}
							target="_blank"
							rel="noopener noreferrer"
							className="inline-flex min-h-6 items-center gap-1 rounded-sm text-cyan-200 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
						>
							{copy.viewProfile}
							<ArrowUpRight size={14} aria-hidden="true" />
						</a>
					</div>
				</>
			)}
		</section>
	)
}
