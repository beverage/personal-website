import type { HackathonResult } from '@/types/portfolio'
import { ArrowUpRight } from 'lucide-react'

interface HackathonResultsProps {
	title: string
	description: string
	results: HackathonResult[]
}

export function HackathonResults({
	title,
	description,
	results,
}: HackathonResultsProps) {
	return (
		<div>
			<h3 className="font-exo2 text-xl font-bold text-white sm:text-3xl">
				{title}
			</h3>
			<p className="mt-2 text-sm leading-relaxed text-white/80">
				{description}
			</p>
			<ul className="mt-5 divide-y divide-cyan-400/20">
				{results.map(result => (
					<li
						key={result.repositoryUrl}
						className="grid gap-2 py-3 first:pt-0 last:pb-0 sm:grid-cols-[7rem_1fr] sm:gap-5"
					>
						<div className="flex items-baseline justify-between gap-3 sm:block">
							<p className="font-semibold text-cyan-300">{result.result}</p>
							<p className="text-xs text-white/70 tabular-nums sm:mt-1">
								{result.date}
							</p>
						</div>
						<div className="min-w-0">
							<h4 className="font-exo2 text-base font-semibold text-white">
								<a
									href={result.repositoryUrl}
									target="_blank"
									rel="noopener noreferrer"
									aria-label={`${result.title} — ${result.repositoryLabel}`}
									className="inline-flex min-h-6 items-center gap-1 rounded-sm underline-offset-4 transition-colors hover:text-cyan-300 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
								>
									{result.title}
									<ArrowUpRight
										size={16}
										aria-hidden="true"
										className="shrink-0 text-cyan-300"
									/>
								</a>
							</h4>
							<p className="mt-0.5 text-xs leading-relaxed text-cyan-200/90">
								{result.event}
							</p>
							<p className="mt-1 text-sm leading-snug text-white/90">
								{result.description}
							</p>
						</div>
					</li>
				))}
			</ul>
		</div>
	)
}
