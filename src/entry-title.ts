import { TFile } from 'obsidian';
import { TogglNoteTimerSettings, SeparatorType } from './types';
import { FrontmatterManager } from './frontmatter';

export class EntryTitleGenerator {
	private settings: TogglNoteTimerSettings;
	private frontmatterManager: FrontmatterManager;

	constructor(settings: TogglNoteTimerSettings, frontmatterManager: FrontmatterManager) {
		this.settings = settings;
		this.frontmatterManager = frontmatterManager;
	}

	updateSettings(settings: TogglNoteTimerSettings): void {
		this.settings = settings;
	}

	// Generate entry title based on file and settings
	async generateTitle(file: TFile): Promise<string> {
		const fileName = file.basename;

		// If parent project linking is disabled, return just the filename
		if (!this.settings.parentProjectEnabled) {
			return fileName;
		}

		// Get parent project from frontmatter
		const parentProject = await this.frontmatterManager.getParentProject(file);

		// If no parent project, return just the filename
		if (!parentProject) {
			return fileName;
		}

		// Get separator
		const separator = this.getSeparator();

		// Combine parent project and filename
		return `${parentProject}${separator}${fileName}`;
	}

	private getSeparator(): string {
		switch (this.settings.separatorType) {
			case 'none':
				return '';
			case 'space':
				return ' ';
			case 'slash':
				return '/';
			case 'custom':
				return this.settings.customSeparator;
			default:
				return '/';
		}
	}
}
