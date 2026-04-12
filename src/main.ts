import { Plugin } from 'obsidian';
import {
	TogglNoteTimerSettings,
	DEFAULT_SETTINGS,
	RunningState,
	TogglProject,
} from './types';
import { TogglNoteTimerSettingTab } from './settings';
import { TogglApi } from './toggl-api';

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

	async onload(): Promise<void> {
		await this.loadPluginData();

		// Initialize API client if token exists
		if (this.settings.apiToken) {
			this.api = new TogglApi(this.settings.apiToken);
			await this.loadProjects();
		}

		// Add settings tab
		this.addSettingTab(new TogglNoteTimerSettingTab(this.app, this));

		// Add ribbon icon
		this.addRibbonIcon('clock', 'Toggl Note Timer', () => {
			// TODO: Open side panel view
		});

		console.log('Toggl Note Timer plugin loaded');
	}

	onunload(): void {
		console.log('Toggl Note Timer plugin unloaded');
	}

	async loadPluginData(): Promise<void> {
		const data = (await this.loadData()) as Partial<PluginData> | null;
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			data?.settings
		);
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
}
