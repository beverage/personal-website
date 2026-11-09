import { PROJECT_LINK_TYPES, PROJECT_STATUS } from '@/types/portfolio'
import { describe, expect, it } from 'vitest'
import { getTranslatedPortfolioData } from '../portfolio'

// Get portfolio data for English locale for testing
const portfolioData = getTranslatedPortfolioData('en')
const { projects } = portfolioData

describe('Portfolio Data', () => {
	describe('projects array', () => {
		it('should contain projects with valid structure', () => {
			expect(projects).toHaveLength(3)

			projects.forEach(project => {
				expect(project).toHaveProperty('id')
				expect(project).toHaveProperty('title')
				expect(project).toHaveProperty('description')
				expect(project).toHaveProperty('longDescription')
				expect(project).toHaveProperty('technologies')
				if (!project.hackathons) {
					expect(project.imageUrl).toBeTruthy()
				}
				expect(project).toHaveProperty('links')
				expect(project).toHaveProperty('status')
			})
		})

		it('should have unique project IDs', () => {
			const ids = projects.map(p => p.id)
			const uniqueIds = new Set(ids)
			expect(uniqueIds.size).toBe(ids.length)
		})

		it('should have valid link types', () => {
			projects.forEach(project => {
				project.links.forEach(link => {
					expect(PROJECT_LINK_TYPES).toContain(link.type)
					// Allow http(s) URLs or internal anchors (#)
					expect(link.url).toMatch(/^(https?:\/\/|#)/)
					expect(link.label).toBeTruthy()
				})
			})
		})

		it('should have valid status values', () => {
			projects.forEach(project => {
				expect(PROJECT_STATUS).toContain(project.status)
			})
		})

		it('should have non-empty technology arrays for individual projects', () => {
			projects
				.filter(project => !project.hackathons)
				.forEach(project => {
					expect(project.technologies.length).toBeGreaterThan(0)
					project.technologies.forEach(tech => {
						expect(tech).toBeTruthy()
						expect(typeof tech).toBe('string')
					})
				})
		})
	})

	describe('portfolioData', () => {
		it('should have correct totalProjects count', () => {
			expect(portfolioData.totalProjects).toBe(projects.length)
		})

		it('should contain the projects array', () => {
			expect(portfolioData.projects).toEqual(projects)
		})
	})

	describe('specific project validation', () => {
		it('should have levelang.app as first project', () => {
			const levelang = projects[0]
			expect(levelang.id).toBe('levelang-app')
			expect(levelang.title).toBe('levelang.app')
			expect(levelang.status).toBe('pre-release')
		})

		it('should have Language Quiz Service as the last project', () => {
			const quizGenerator = projects[2]
			expect(quizGenerator.id).toBe('language-quiz-service')
			expect(quizGenerator.title).toBe('Language Quiz Service')
			expect(quizGenerator.technologies).toContain('OpenAI')
		})

		it.each(['en', 'fr'] as const)(
			'should group four localized hackathon results as the second project (%s)',
			language => {
				const hackathons = getTranslatedPortfolioData(language).projects[1]
				expect(hackathons.id).toBe('hackathons')
				expect(hackathons.hackathons).toHaveLength(4)
				for (const entry of hackathons.hackathons!) {
					for (const text of [
						entry.title,
						entry.result,
						entry.date,
						entry.event,
						entry.description,
						entry.repositoryLabel,
					]) {
						expect(text).toBeTruthy()
					}
					expect(entry.repositoryUrl).toMatch(
						/^https:\/\/github.com\/beverage\//,
					)
				}
			},
		)
	})
})
