import { Notice, Plugin, TFile } from 'obsidian';
import {
	TogglNoteTimerSettings,
	DEFAULT_SETTINGS,
	RunningState,
	TogglProject,
} from './types';
import { TogglNoteTimerSettingTab } from './settings';
import { TogglApi } from './toggl-api';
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
};

export default class TogglNoteTimerPlugin extends Plugin {
	settings: TogglNoteTimerSettings = DEFAULT_SETTINGS;
	runningState: RunningState = DEFAULT_RUNNING_STATE;
	api: TogglApi | null = null;
	projects: TogglProject[] = [];
	frontmatterManager: FrontmatterManager | null = null;
	entryTitleGenerator: EntryTitleGenerator | null = null;
	private view: TogglNoteTimerView | null = null;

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
			this.view = new TogglNoteTimerView(leaf, this);
			return this.view;
		});

		// Add settings tab
		this.addSettingTab(new TogglNoteTimerSettingTab(this.app, this));

		// Add ribbon icon to open side panel
		this.addRibbonIcon('clock', 'Toggl Note Timer', () => {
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

		console.log('Toggl Note Timer plugin loaded');
	}

	onunload(): void {
		// Detach view leaves
		this.app.workspace.detachLeavesOfType(VIEW_TYPE_TOGGL_TIMER);
		console.log('Toggl Note Timer plugin unloaded');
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
			console.error('Failed to load projects:', error);
			this.projects = [];
		}
	}

	// Get project by ID
	getProjectById(projectId: number): TogglProject | undefined {
		return this.projects.find((p) => p.id === projectId);
	}

	// Start timer for a file
	async startTimer(file: TFile, projectId: number): Promise<void> {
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
				projectId: projectId.toString(),
				startTime: entry.start,
				entryId: entry.id.toString(),
			};
			await this.saveRunningState();

			// Update frontmatter
			await this.frontmatterManager.onStart(file, projectId);

			new Notice(`Timer started: ${title}`);
		} catch (error) {
			console.error('Failed to start timer:', error);
			new Notice('Failed to start timer. Check console for details.');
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

			new Notice('Timer stopped');
		} catch (error) {
			console.error('Failed to stop timer:', error);
			new Notice('Failed to stop timer. Check console for details.');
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

			// Calculate duration and update frontmatter if file still exists
			if (filePath && projectId) {
				const file = this.app.vault.getAbstractFileByPath(filePath);
				if (file instanceof TFile) {
					// Generate title for duration calculation
					const title =
						await this.entryTitleGenerator?.generateTitle(file);
					if (title) {
						// Calculate total duration
						const duration = await this.api.calculateDuration(
							parseInt(projectId),
							title,
							this.settings.durationPeriodDays
						);

						// Update frontmatter with duration
						await this.frontmatterManager.onEnd(file, duration);
					}
				}
			}

			// Clear running state
			this.runningState = DEFAULT_RUNNING_STATE;
			await this.saveRunningState();

			new Notice('Timer ended');
		} catch (error) {
			console.error('Failed to end timer:', error);
			new Notice('Failed to end timer. Check console for details.');
			throw error;
		}
	}

	// Refresh view
	refreshView(): void {
		if (this.view) {
			this.view.refresh();
		}
	}
}
