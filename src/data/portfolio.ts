import type { Language } from '@/contexts/LanguageContext'
import enTranslations from '@/locales/en.json'
import frTranslations from '@/locales/fr.json'
import type { PortfolioData, Project } from '@/types/portfolio'

const translations = {
	en: enTranslations,
	fr: frTranslations,
}

// Base project data (without translatable content)
const baseProjects = [
	{
		id: 'levelang-app',
		technologies: [
			'React Native',
			'Expo',
			'TypeScript',
			'Python',
			'FastAPI',
			'PostgreSQL',
			'Supabase',
			'Redis',
			'Gemini',
			'MCP',
			'OpenTelemetry',
			'Grafana',
		],
		imageUrl: '/images/portfolio/levelang-placeholder.svg',
		previewVideos: [
			'/videos/portfolio/levelang-hero-360.webm',
			'/videos/portfolio/levelang-demo-right-360.webm',
			'/videos/portfolio/levelang-demo-center-360.webm',
			'/videos/portfolio/levelang-demo-voice-360.webm',
		],
		expandedVideos: [
			'/videos/portfolio/levelang-hero-1024.webm',
			'/videos/portfolio/levelang-demo-right-1024.webm',
			'/videos/portfolio/levelang-demo-center-1024.webm',
			'/videos/portfolio/levelang-demo-voice-1024.webm',
		],
		links: [
			{
				labelKey: 'gallery',
				url: '#gallery',
				type: 'gallery' as const,
			},
			{
				labelKey: 'viewGithub',
				url: 'https://github.com/beverage/levelang-mcp',
				type: 'github' as const,
			},
			{
				labelKey: 'visitWebsite',
				url: 'https://www.levelang.app',
				type: 'website' as const,
			},
		],
		status: 'pre-release' as const,
		translationKey: 'levelang' as const,
	},
	{
		id: 'hackathons',
		technologies: [],
		links: [],
		status: 'completed' as const,
		translationKey: 'hackathons' as const,
		hackathons: [
			{
				key: 'voiceToMap' as const,
				repositoryUrl: 'https://github.com/beverage/edth-hackathon',
			},
			{
				key: 'callable' as const,
				repositoryUrl: 'https://github.com/beverage/callableai',
			},
			{
				key: 'launchpilot' as const,
				repositoryUrl: 'https://github.com/beverage/launchpilot',
			},
			{
				key: 'mirrorVoice' as const,
				repositoryUrl: 'https://github.com/beverage/levelang-voice',
			},
			{
				key: 'afterflow' as const,
				repositoryUrl: 'https://github.com/beverage/afterflow',
			},
		],
	},
	{
		id: 'language-quiz-service',
		technologies: [
			'Python',
			'FastAPI',
			'PostgreSQL',
			'Supabase',
			'Kafka',
			'OpenAI',
			'Docker',
			'Fly.io',
		],
		imageUrl: '/images/portfolio/quiz-service-placeholder.svg',
		links: [
			{
				labelKey: 'viewGithub',
				url: 'https://github.com/beverage/language-quiz-service',
				type: 'github' as const,
			},
			{
				labelKey: 'apiDocs',
				url: 'https://registry.scalar.com/@lqs/apis/language-quiz-service-api/latest',
				type: 'api' as const,
			},
			{
				labelKey: 'tryQuiz',
				url: '#quiz', // Internal navigation - uses LQS_SERVICE_URL via API route
				type: 'demo' as const,
			},
		],
		status: 'in-progress' as const,
		translationKey: 'quiz' as const,
	},
]

export const getTranslatedPortfolioData = (
	language: Language,
): PortfolioData => {
	const t = translations[language].projects

	const projects: Project[] = baseProjects.map(project => {
		const projectTranslations = t[project.translationKey]

		return {
			id: project.id,
			title: projectTranslations.title,
			description: projectTranslations.description,
			longDescription: projectTranslations.longDescription,
			technologies: project.technologies,
			imageUrl: project.imageUrl,
			previewVideos: project.previewVideos,
			expandedVideos: project.expandedVideos,
			links: project.links.map(link => ({
				label: (projectTranslations.links as Record<string, string>)[
					link.labelKey
				],
				url: link.url,
				type: link.type,
			})),
			status: project.status,
			hackathons: project.hackathons?.map(entry => ({
				...t.hackathons.entries[entry.key],
				repositoryUrl: entry.repositoryUrl,
				repositoryLabel: t.hackathons.repositoryLabel,
			})),
		}
	})

	return {
		projects,
		totalProjects: projects.length,
	}
}
