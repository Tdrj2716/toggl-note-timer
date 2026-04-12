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

		const cache = this.app.metadataCache.getFileCache(file);
		if (!cache?.frontmatter) {
			return null;
		}

		const projectValue = cache.frontmatter[this.settings.parentProjectKey];
		if (!projectValue) {
			return null;
		}

		// Handle different value types
		if (typeof projectValue === 'string') {
			return this.parseProjectValue(projectValue);
		}

		// If it's an array, return null (multiple projects not supported)
		if (Array.isArray(projectValue)) {
			return null;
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

	private parseProjectValue(value: string): string | null {
		// Check if it contains multiple links (comma-separated)
		const linkPattern = /\[\[([^\]]+)\]\]/g;
		const matches = value.match(linkPattern);

		if (matches && matches.length > 1) {
			// Multiple links, return null
			return null;
		}

		// Single link or plain string
		const singleLinkMatch = value.match(/\[\[([^\]|#]+)(?:[|#][^\]]+)?\]\]/);
		if (singleLinkMatch) {
			// Extract filename from link (handle paths, aliases, headers)
			const linkContent = singleLinkMatch[1];
			// Remove any remaining path
			if (linkContent) {
				const parts = linkContent.split('/');
				return parts[parts.length - 1] || null;
			}
		}

		// Plain string (not a link)
		if (!value.includes('[[')) {
			return value.trim();
		}

		return null;
	}
}
