import { App, TFile } from 'obsidian';
import { TogglNoteTimerSettings } from './types';

export class FrontmatterManager {
	private app: App;
	private settings: TogglNoteTimerSettings;

	constructor(app: App, settings: TogglNoteTimerSettings) {
		this.app = app;
		this.settings = settings;
	}

	updateSettings(settings: TogglNoteTimerSettings): void {
		this.settings = settings;
	}

	// Update frontmatter when timer starts
	async onStart(file: TFile, projectId: number): Promise<void> {
		await this.app.fileManager.processFrontMatter(file, (frontmatter) => {
			// Set toggl_project_id
			frontmatter['toggl_project_id'] = projectId.toString();

			// Set status if enabled
			if (this.settings.statusEnabled) {
				frontmatter[this.settings.statusKey] = this.settings.statusValueStart;
			}
		});
	}

	// Update frontmatter when timer stops (paused)
	async onStop(file: TFile): Promise<void> {
		await this.app.fileManager.processFrontMatter(file, (frontmatter) => {
			// Update status if enabled
			if (this.settings.statusEnabled) {
				frontmatter[this.settings.statusKey] = this.settings.statusValueStop;
			}
		});
	}

	// Update frontmatter when timer ends (completed)
	async onEnd(file: TFile, durationSeconds: number): Promise<void> {
		await this.app.fileManager.processFrontMatter(file, (frontmatter) => {
			// Set duration
			frontmatter['duration'] = durationSeconds;

			// Update status if enabled
			if (this.settings.statusEnabled) {
				frontmatter[this.settings.statusKey] = this.settings.statusValueEnd;
			}
		});
	}

	// Get parent project name from frontmatter
	async getParentProject(file: TFile): Promise<string | null> {
		if (!this.settings.parentProjectEnabled) {
			return null;
		}

		const key = this.settings.parentProjectKey;

		// Use processFrontMatter to get the raw YAML value directly
		// This is more reliable than metadataCache for complex values
		return new Promise((resolve) => {
			this.app.fileManager.processFrontMatter(file, (frontmatter) => {
				const value = frontmatter[key];
				const result = this.extractProjectName(value);
				resolve(result);
			});
		});
	}

	// Extract project name from various frontmatter value formats
	private extractProjectName(value: unknown): string | null {
		// Handle null/undefined
		if (value == null) {
			return null;
		}

		// Handle array values (e.g., projects: ["[[Project]]"] or projects: [Project])
		if (Array.isArray(value)) {
			if (value.length === 0) {
				return null;
			}
			// Recursively process the first element
			return this.extractProjectName(value[0]);
		}

		// Handle string values
		if (typeof value === 'string') {
			const trimmed = value.trim();
			if (!trimmed) {
				return null;
			}

			// Check for empty wikilink [[]]
			if (trimmed === '[[]]') {
				return null;
			}

			// If it looks like a wikilink [[...]], extract the content
			const linkMatch = trimmed.match(/^\[\[([^\]]+)\]\]$/);
			if (linkMatch) {
				const linkContent = linkMatch[1];
				if (!linkContent.trim()) {
					return null;
				}
				// Remove header references (#) and display text (|)
				const linkPath = linkContent.split('#')[0].split('|')[0].trim();
				// Get the filename from path
				const parts = linkPath.split('/');
				return parts[parts.length - 1] || null;
			}

			// If it contains multiple wikilinks, return null (ambiguous)
			if (/\[\[([^\]]+)\]\].*\[\[([^\]]+)\]\]/.test(trimmed)) {
				return null;
			}

			// Return plain text value (e.g., "dummy_project")
			return trimmed;
		}

		// Handle other types (number, boolean, etc.) - convert to string
		if (typeof value === 'number' || typeof value === 'boolean') {
			return String(value);
		}

		return null;
	}

	// Get toggl_project_id from frontmatter
	async getTogglProjectId(file: TFile): Promise<string | null> {
		const cache = this.app.metadataCache.getFileCache(file);
		if (!cache?.frontmatter) {
			return null;
		}

		const projectId = cache.frontmatter['toggl_project_id'];
		return projectId ? String(projectId) : null;
	}

}
