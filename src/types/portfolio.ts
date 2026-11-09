/**
 * Portfolio project data types
 */

export const PROJECT_LINK_TYPES = [
	'github',
	'demo',
	'website',
	'api',
	'gallery',
] as const
export type ProjectLinkType = (typeof PROJECT_LINK_TYPES)[number]

export const PROJECT_STATUS = [
	'completed',
	'pre-release',
	'in-progress',
	'planned',
] as const
export type ProjectStatus = (typeof PROJECT_STATUS)[number]

export interface ProjectLink {
	label: string
	url: string
	type: ProjectLinkType
}

export interface HackathonResult {
	title: string
	result: string
	date: string
	event: string
	description: string
	repositoryUrl: string
	repositoryLabel: string
}

export interface Project {
	id: string
	title: string
	description: string
	longDescription: string
	technologies: string[]
	imageUrl?: string
	hackathons?: HackathonResult[]
	/** Optional array of video URLs for preview carousel (lower resolution) */
	previewVideos?: string[]
	/** Optional array of video URLs for expanded gallery modal (higher resolution) */
	expandedVideos?: string[]
	links: ProjectLink[]
	status: ProjectStatus
}

export interface PortfolioData {
	projects: Project[]
	totalProjects: number
}
