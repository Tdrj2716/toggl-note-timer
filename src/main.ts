import { Notice, Plugin, TFile } from 'obsidian';
import {
	TogglNoteTimerSettings,
	DEFAULT_SETTINGS,
	RunningState,
	TogglProject,
} from './types';
import { TogglNoteTimerSettingTab } from './settings';
import { TogglApi, TogglApiError } from './toggl-api';
import { TogglNoteTimerView, VIEW_TYPE_TOGGL_TIMER } from './view';
import { FrontmatterManager } from './frontmatter';
import { EntryTitleGenerator } from './entry-title';

// Data structure saved to data.json
interface PluginData {
	settings: TogglNoteTimerSettings;
	runningState: RunningState;
}

const DEFAULT_RUNNING_STATE: RunningState = {
	filePath: null,
	projectId: null,
	startTime: null,
	entryId: null,
	description: null,
};

export default class TogglNoteTimerPlugin extends Plugin {
	settings: TogglNoteTimerSettings = DEFAULT_SETTINGS;
	runningState: RunningState = DEFAULT_RUNNING_STATE;
	api: TogglApi | null = null;
	projects: TogglProject[] = [];
	frontmatterManager: FrontmatterManager | null = null;
	entryTitleGenerator: EntryTitleGenerator | null = null;
	private syncIntervalId: number | null = null;

  getIcon(): string {
    return 'timer';
  }

	async onload(): Promise<void> {
		await this.loadPluginData();

		// Initialize managers
		this.frontmatterManager = new FrontmatterManager(this.app, this.settings);
		this.entryTitleGenerator = new EntryTitleGenerator(
			this.settings,
			this.frontmatterManager
		);

		// Initialize API client if token exists
		if (this.settings.apiToken) {
			this.api = new TogglApi(this.settings.apiToken);
			await this.loadProjects();
		}

		// Register view
		this.registerView(VIEW_TYPE_TOGGL_TIMER, (leaf) => {
			return new TogglNoteTimerView(leaf, this);
		});

		// Add settings tab
		this.addSettingTab(new TogglNoteTimerSettingTab(this.app, this));

		// Add ribbon icon to open side panel
		this.addRibbonIcon(this.getIcon(), 'Toggl Note Timer', () => {
			this.activateView();
		});

		// Add command to open side panel
		this.addCommand({
			id: 'open-toggl-timer-view',
			name: 'Open Toggl Timer panel',
			callback: () => {
				this.activateView();
			},
		});

		// Restore running state on startup
		await this.restoreRunningState();

		// Start periodic sync if there's a running entry
		this.startPeriodicSync();

	}

	onunload(): void {
		this.stopPeriodicSync();
	}

	async activateView(): Promise<void> {
		const { workspace } = this.app;

		let leaf = workspace.getLeavesOfType(VIEW_TYPE_TOGGL_TIMER)[0];

		if (!leaf) {
			// Create new leaf in right sidebar
			const rightLeaf = workspace.getRightLeaf(false);
			if (rightLeaf) {
				leaf = rightLeaf;
				await leaf.setViewState({
					type: VIEW_TYPE_TOGGL_TIMER,
					active: true,
				});
			}
		}

		if (leaf) {
			workspace.revealLeaf(leaf);
		}
	}

	async loadPluginData(): Promise<void> {
		const data = (await this.loadData()) as Partial<PluginData> | null;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, data?.settings);
		this.runningState = Object.assign(
			{},
			DEFAULT_RUNNING_STATE,
			data?.runningState
		);
	}

	async saveSettings(): Promise<void> {
		await this.savePluginData();

		// Reinitialize API client when token changes
		if (this.settings.apiToken) {
			this.api = new TogglApi(this.settings.apiToken);
		} else {
			this.api = null;
		}

		// Update managers with new settings
		if (this.frontmatterManager) {
			this.frontmatterManager.updateSettings(this.settings);
		}
		if (this.entryTitleGenerator) {
			this.entryTitleGenerator.updateSettings(this.settings);
		}
	}

	async saveRunningState(): Promise<void> {
		await this.savePluginData();
	}

	private async savePluginData(): Promise<void> {
		const data: PluginData = {
			settings: this.settings,
			runningState: this.runningState,
		};
		await this.saveData(data);
	}

	async loadProjects(): Promise<void> {
		if (!this.api || !this.settings.workspaceId) {
			this.projects = [];
			return;
		}

		try {
			this.projects = await this.api.getProjects(this.settings.workspaceId);
		} catch (error) {
			this.showError(error, 'Failed to load projects');
			this.projects = [];
		}
	}

	// Get project by ID
	getProjectById(projectId: number): TogglProject | undefined {
		return this.projects.find((p) => p.id === projectId);
	}

	// Show error notification with user-friendly message
	private showError(error: unknown, fallbackMessage: string): void {
		if (error instanceof TogglApiError) {
			new Notice(error.getUserFriendlyMessage());
		} else {
			new Notice(fallbackMessage);
		}
		console.error(fallbackMessage, error);
	}

	// Start timer for a file
	async startTimer(file: TFile, projectId?: number): Promise<void> {
		if (!this.api || !this.entryTitleGenerator || !this.frontmatterManager) {
			new Notice('Plugin not properly initialized');
			return;
		}

		try {
			// Generate entry title
			const title = await this.entryTitleGenerator.generateTitle(file);

			// Create time entry in Toggl
			const entry = await this.api.startEntry(
				this.settings.workspaceId,
				title,
				projectId
			);

			// Update running state
			this.runningState = {
				filePath: file.path,
				projectId: projectId ? projectId.toString() : null,
				startTime: entry.start,
				entryId: entry.id.toString(),
				description: title,
			};
			await this.saveRunningState();

			// Update frontmatter
			await this.frontmatterManager.onStart(file);

			// Start periodic sync
			this.startPeriodicSync();

			new Notice(`Timer started: ${title}`);
		} catch (error) {
			this.showError(error, 'Failed to start timer');
			throw error;
		}
	}

	// Stop timer (pause)
	async stopTimer(): Promise<void> {
		if (!this.api || !this.frontmatterManager) {
			new Notice('Plugin not properly initialized');
			return;
		}

		if (!this.runningState.entryId) {
			new Notice('No timer running');
			return;
		}

		try {
			// Stop time entry in Toggl
			await this.api.stopEntry(
				this.settings.workspaceId,
				parseInt(this.runningState.entryId)
			);

			// Update frontmatter if file still exists
			if (this.runningState.filePath) {
				const file = this.app.vault.getAbstractFileByPath(
					this.runningState.filePath
				);
				if (file instanceof TFile) {
					await this.frontmatterManager.onStop(file);
				}
			}

			// Clear running state
			this.runningState = DEFAULT_RUNNING_STATE;
			await this.saveRunningState();

			// Stop periodic sync
			this.stopPeriodicSync();

			new Notice('Timer stopped');
		} catch (error) {
			this.showError(error, 'Failed to stop timer');
			throw error;
		}
	}

	// End timer (complete with duration)
	async endTimer(): Promise<void> {
		if (!this.api || !this.frontmatterManager) {
			new Notice('Plugin not properly initialized');
			return;
		}

		if (!this.runningState.entryId) {
			new Notice('No timer running');
			return;
		}

		const filePath = this.runningState.filePath;
		const projectId = this.runningState.projectId;

		try {
			// Stop time entry in Toggl
			await this.api.stopEntry(
				this.settings.workspaceId,
				parseInt(this.runningState.entryId)
			);

			// Update frontmatter if file still exists
			if (filePath) {
				const file = this.app.vault.getAbstractFileByPath(filePath);
				if (file instanceof TFile && this.entryTitleGenerator) {
					const title = await this.entryTitleGenerator.generateTitle(file);
					if (title) {
						// Calculate duration by description only
						const duration = await this.api.calculateDuration(
							title,
							this.settings.durationPeriodDays
						);

						// Update frontmatter with duration
						const result = await this.frontmatterManager.onEnd(file, duration);
						if (result.warning) {
							new Notice(result.warning);
						}
					}
				}
			}

			// Clear running state
			this.runningState = DEFAULT_RUNNING_STATE;
			await this.saveRunningState();

			// Stop periodic sync
			this.stopPeriodicSync();

			new Notice('Timer ended');
		} catch (error) {
			this.showError(error, 'Failed to end timer');
			throw error;
		}
	}

	// Update a running entry's project and start time
	async updateRunningEntry(projectId: number | null, startTime: string): Promise<void> {
		if (!this.api || !this.settings.workspaceId) {
			new Notice('Plugin not properly initialized');
			return;
		}
		if (!this.runningState.entryId) {
			new Notice('No timer running');
			return;
		}
		try {
			await this.api.updateEntry(
				this.settings.workspaceId,
				parseInt(this.runningState.entryId),
				{
					project_id: projectId,
					start: startTime,
					description: this.runningState.description,
				}
			);
			this.runningState = {
				...this.runningState,
				projectId: projectId !== null ? projectId.toString() : null,
				startTime: startTime,
			};
			await this.saveRunningState();
		} catch (error) {
			this.showError(error, 'Failed to update timer');
			throw error;
		}
	}

	// Write accumulated duration for a file without stopping a running timer
	async writeFileDuration(file: TFile): Promise<void> {
		if (!this.api || !this.entryTitleGenerator || !this.frontmatterManager) {
			new Notice('Plugin not properly initialized');
			return;
		}

		try {
			const title = await this.entryTitleGenerator.generateTitle(file);
			if (!title) {
				new Notice('Could not generate entry title for this file');
				return;
			}

			const duration = await this.api.calculateDuration(
				title,
				this.settings.durationPeriodDays
			);
			const result = await this.frontmatterManager.onEnd(file, duration);
			if (result.warning) {
				new Notice(result.warning);
			}

			new Notice('Duration written to note');
		} catch (error) {
			this.showError(error, 'Failed to write duration');
		}
	}

	// Refresh view
	async refreshView(): Promise<void> {
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_TOGGL_TIMER)) {
			if (leaf.view instanceof TogglNoteTimerView) {
				await leaf.view.refresh();
			}
		}
	}

	// Restore running state on startup
	private async restoreRunningState(): Promise<void> {
		if (!this.api) return;

		try {
			// Get current running entry from Toggl
			const currentEntry = await this.api.getCurrentEntry();

			if (currentEntry && this.runningState.entryId) {
				// Check if the running entry matches our saved state
				if (currentEntry.id.toString() === this.runningState.entryId) {
					// Entry is still running, state is valid
					return;
				}
			}

			if (currentEntry && !this.runningState.entryId) {
				// There's a running entry in Toggl but we don't have it saved
				// This might be from another device or session
			}

			if (!currentEntry && this.runningState.entryId) {
				// We have a saved state but no running entry in Toggl
				// The entry was stopped externally, clear our state
				this.runningState = DEFAULT_RUNNING_STATE;
				await this.saveRunningState();
				await this.refreshView();
			}
		} catch (error) {
			console.error('Failed to restore running state:', error);
		}
	}

	// Start periodic sync with Toggl
	private startPeriodicSync(): void {
		// Clear any existing interval
		this.stopPeriodicSync();

		// Only sync if there's a running entry
		if (!this.runningState.entryId) return;

		const intervalMs = this.settings.syncIntervalMinutes * 60 * 1000;

		this.syncIntervalId = window.setInterval(() => {
			this.syncWithToggl();
		}, intervalMs);

		// Register the interval so it's cleared on plugin unload
		this.registerInterval(this.syncIntervalId);
	}

	// Stop periodic sync
	private stopPeriodicSync(): void {
		if (this.syncIntervalId !== null) {
			window.clearInterval(this.syncIntervalId);
			this.syncIntervalId = null;
		}
	}

	// Sync with Toggl API
	private async syncWithToggl(): Promise<void> {
		if (!this.api || !this.runningState.entryId) {
			this.stopPeriodicSync();
			return;
		}

		try {
			const currentEntry = await this.api.getCurrentEntry();

			if (!currentEntry) {
				// Entry was stopped externally
				new Notice('Timer was stopped externally');

				// Update frontmatter if file still exists
				if (this.runningState.filePath && this.frontmatterManager) {
					const file = this.app.vault.getAbstractFileByPath(
						this.runningState.filePath
					);
					if (file instanceof TFile) {
						await this.frontmatterManager.onStop(file);
					}
				}

				// Clear state
				this.runningState = DEFAULT_RUNNING_STATE;
				await this.saveRunningState();
				this.stopPeriodicSync();
				await this.refreshView();
				return;
			}

			if (currentEntry.id.toString() !== this.runningState.entryId) {
				// A different entry is running
				new Notice('A different timer is running in Toggl');

				this.runningState = DEFAULT_RUNNING_STATE;
				await this.saveRunningState();
				this.stopPeriodicSync();
				await this.refreshView();
			}
		} catch (error) {
			console.error('Sync failed:', error);
			// Show error for rate limiting, but don't stop syncing
			if (error instanceof TogglApiError && error.isRateLimited) {
				new Notice('Toggl API rate limit reached. Sync will retry later.');
			}
		}
	}
}
