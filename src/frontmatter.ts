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
	async onStart(file: TFile): Promise<void> {
		await this.app.fileManager.processFrontMatter(file, (frontmatter) => {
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

	// Result type for onEnd
	// Update frontmatter when timer ends (completed)
	async onEnd(file: TFile, durationSeconds: number): Promise<{ warning?: string }> {
		let warning: string | undefined;

		await this.app.fileManager.processFrontMatter(file, (frontmatter) => {
			const key = this.settings.durationKey;

			// Convert seconds to the configured unit
			const convertedDuration = this.convertDuration(durationSeconds);

			// Get existing value
			const existingValue = frontmatter[key];
			let newDuration = convertedDuration;

			// Check if existing value is a non-negative number
			if (typeof existingValue === 'number' && !isNaN(existingValue)) {
				if (existingValue >= 0) {
					// Add to existing non-negative value
					newDuration = existingValue + convertedDuration;
				} else {
					// Negative number - replace and warn
					warning = `Existing duration was negative (${existingValue}). Replaced with new value.`;
				}
			} else if (existingValue !== undefined && existingValue !== null) {
				// Non-numeric value exists - replace and warn
				warning = `Existing duration was not a number (${existingValue}). Replaced with new value.`;
			}

			frontmatter[key] = newDuration;

			// Update status if enabled
			if (this.settings.statusEnabled) {
				frontmatter[this.settings.statusKey] = this.settings.statusValueEnd;
			}
		});

		return { warning };
	}

	// Convert seconds to the configured duration unit
	private convertDuration(seconds: number): number {
		switch (this.settings.durationUnit) {
			case 'minute':
				return seconds / 60;
			case 'hour':
				return seconds / 3600;
			case 'second':
			default:
				return seconds;
		}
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
			if (linkMatch && linkMatch[1]) {
				const linkContent = linkMatch[1];
				if (!linkContent.trim()) {
					return null;
				}
				// Remove header references (#) and display text (|)
				const linkPath = linkContent.split('#')[0]?.split('|')[0]?.trim();
				if (!linkPath) {
					return null;
				}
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
