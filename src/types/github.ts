export interface ContributionDay {
	date: string
	count: number
	level: number
}

export interface GitHubContributionsResponse {
	profileUrl: string
	contributions: ContributionDay[]
}
