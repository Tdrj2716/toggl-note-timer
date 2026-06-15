import { App, Notice, PluginSettingTab, Setting, TextComponent } from 'obsidian';
import TogglNoteTimerPlugin from './main';
import { TogglApi } from './toggl-api';
import { TogglWorkspace, SeparatorType, DurationUnit } from './types';

export class TogglNoteTimerSettingTab extends PluginSettingTab {
	plugin: TogglNoteTimerPlugin;
	private workspaces: TogglWorkspace[] = [];

	constructor(app: App, plugin: TogglNoteTimerPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	async display(): Promise<void> {
		const { containerEl } = this;
		containerEl.empty();

		// ===== Toggl API Settings =====
		containerEl.createEl('h3', { text: 'Toggl API Settings' });

		let tokenInput: TextComponent;
		let tokenVisible = false;

		new Setting(containerEl)
			.setName('API Token')
			.setDesc('Your Toggl Track API token. Find it at Profile Settings > API Token on Toggl app.')
			.addText((text) => {
				tokenInput = text;
				text.inputEl.type = 'password';
				text
					.setPlaceholder('Enter your API token')
					.setValue(this.plugin.settings.apiToken)
					.onChange(async (value) => {
						this.plugin.settings.apiToken = value;
						await this.plugin.saveSettings();
					});
			})
			.addExtraButton((button) => {
				button
					.setIcon('eye')
					.setTooltip('Show/Hide token')
					.onClick(() => {
						tokenVisible = !tokenVisible;
						tokenInput.inputEl.type = tokenVisible ? 'text' : 'password';
						button.setIcon(tokenVisible ? 'eye-off' : 'eye');
					});
			})
			.addButton((button) =>
				button.setButtonText('Validate').onClick(async () => {
					if (!this.plugin.settings.apiToken) {
						new Notice('Please enter an API token first.');
						return;
					}
					const api = new TogglApi(this.plugin.settings.apiToken);
					const isValid = await api.validateToken();
					if (isValid) {
						new Notice('API token is valid!');
						await this.loadWorkspaces();
						this.display();
					} else {
						new Notice('Invalid API token. Please check and try again.');
					}
				})
			);

		// Workspace selection (only show if token is set)
		if (this.plugin.settings.apiToken) {
			await this.loadWorkspaces();

			new Setting(containerEl)
				.setName('Workspace')
				.setDesc('Select the Toggl workspace to use.')
				.addDropdown((dropdown) => {
					dropdown.addOption('', 'Select a workspace...');
					for (const workspace of this.workspaces) {
						dropdown.addOption(workspace.id.toString(), workspace.name);
					}
					dropdown.setValue(this.plugin.settings.workspaceId);
					dropdown.onChange(async (value) => {
						this.plugin.settings.workspaceId = value;
						await this.plugin.saveSettings();
						await this.plugin.loadProjects();
					});
				});
		}

		// ===== Folder Settings =====
		containerEl.createEl('h3', { text: 'Folder Settings' });

		new Setting(containerEl)
			.setName('Enable folder restriction')
			.setDesc('Only allow time tracking for files in the specified folder.')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.folderRestrictionEnabled)
					.onChange(async (value) => {
						this.plugin.settings.folderRestrictionEnabled = value;
						await this.plugin.saveSettings();
						targetFolderSetting.settingEl.style.display = value ? '' : 'none';
					})
			);

		const targetFolderSetting = new Setting(containerEl)
			.setName('Target folder')
			.setDesc('Path to the folder containing trackable files.')
			.addText((text) =>
				text
					.setPlaceholder('e.g., Projects/Tasks')
					.setValue(this.plugin.settings.targetFolder)
					.onChange(async (value) => {
						this.plugin.settings.targetFolder = value;
						await this.plugin.saveSettings();
					})
			);
		targetFolderSetting.settingEl.style.display =
			this.plugin.settings.folderRestrictionEnabled ? '' : 'none';

		// ===== Parent Item Settings =====
		containerEl.createEl('h3', { text: 'Parent Item Settings' });

		new Setting(containerEl)
			.setName('Enable parent item linking')
			.setDesc('Prefix entry title with parent item (project, task, etc.) name from frontmatter. The parent item can be a string or an internal link.')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.parentProjectEnabled)
					.onChange(async (value) => {
						this.plugin.settings.parentProjectEnabled = value;
						await this.plugin.saveSettings();
						updateParentVisibility(value, this.plugin.settings.separatorType);
					})
			);

		const parentProjectKeySetting = new Setting(containerEl)
			.setName('Parent item key')
			.setDesc('Frontmatter key name for parent item.')
			.addText((text) =>
				text
					.setPlaceholder('project')
					.setValue(this.plugin.settings.parentProjectKey)
					.onChange(async (value) => {
						this.plugin.settings.parentProjectKey = value;
						await this.plugin.saveSettings();
					})
			);

		const separatorTypeSetting = new Setting(containerEl)
			.setName('Separator type')
			.setDesc('Separator between parent item and file name.')
			.addDropdown((dropdown) => {
				dropdown.addOption('none', 'None');
				dropdown.addOption('space', 'Space');
				dropdown.addOption('slash', '/ (Slash)');
				dropdown.addOption('custom', 'Custom');
				dropdown.setValue(this.plugin.settings.separatorType);
				dropdown.onChange(async (value) => {
					this.plugin.settings.separatorType = value as SeparatorType;
					await this.plugin.saveSettings();
					customSeparatorSetting.settingEl.style.display =
						this.plugin.settings.parentProjectEnabled && value === 'custom' ? '' : 'none';
				});
			});

		const customSeparatorSetting = new Setting(containerEl)
			.setName('Custom separator')
			.setDesc('Enter your custom separator string.')
			.addText((text) =>
				text
					.setPlaceholder(' > ')
					.setValue(this.plugin.settings.customSeparator)
					.onChange(async (value) => {
						this.plugin.settings.customSeparator = value;
						await this.plugin.saveSettings();
					})
			);

		const updateParentVisibility = (enabled: boolean, sep: string) => {
			parentProjectKeySetting.settingEl.style.display = enabled ? '' : 'none';
			separatorTypeSetting.settingEl.style.display = enabled ? '' : 'none';
			customSeparatorSetting.settingEl.style.display =
				enabled && sep === 'custom' ? '' : 'none';
		};
		updateParentVisibility(
			this.plugin.settings.parentProjectEnabled,
			this.plugin.settings.separatorType
		);

		// ===== Duration Settings =====
		containerEl.createEl('h3', { text: 'Duration Settings' });

		new Setting(containerEl)
			.setName('Duration key')
			.setDesc('Frontmatter key name for storing duration.')
			.addText((text) =>
				text
					.setPlaceholder('duration')
					.setValue(this.plugin.settings.durationKey)
					.onChange(async (value) => {
						this.plugin.settings.durationKey = value || 'duration';
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Duration unit')
			.setDesc('Unit for the duration value in frontmatter.')
			.addDropdown((dropdown) => {
				dropdown.addOption('second', 'Seconds');
				dropdown.addOption('minute', 'Minutes');
				dropdown.addOption('hour', 'Hours');
				dropdown.setValue(this.plugin.settings.durationUnit);
				dropdown.onChange(async (value) => {
					this.plugin.settings.durationUnit = value as DurationUnit;
					await this.plugin.saveSettings();
				});
			});

		new Setting(containerEl)
			.setName('Aggregation period')
			.setDesc('Number of days to include when calculating total duration.')
			.addSlider((slider) =>
				slider
					.setLimits(1, 30, 1)
					.setValue(this.plugin.settings.durationPeriodDays)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.durationPeriodDays = value;
						await this.plugin.saveSettings();
					})
			);

		// ===== Sync Settings =====
		containerEl.createEl('h3', { text: 'Sync Settings' });

		new Setting(containerEl)
			.setName('Sync interval')
			.setDesc('How often to sync with Toggl API (in minutes). Default is 3 minutes, per the free plan\'s access limits.')
			.addSlider((slider) =>
				slider
					.setLimits(1, 15, 1)
					.setValue(this.plugin.settings.syncIntervalMinutes)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.syncIntervalMinutes = value;
						await this.plugin.saveSettings();
					})
			);

		// ===== Status Frontmatter Settings =====
		containerEl.createEl('h3', { text: 'Status Frontmatter Settings' });

		new Setting(containerEl)
			.setName('Enable status tracking')
			.setDesc('Update status frontmatter when starting/stopping/ending entries.')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.statusEnabled)
					.onChange(async (value) => {
						this.plugin.settings.statusEnabled = value;
						await this.plugin.saveSettings();
						updateStatusVisibility(value);
					})
			);

		const statusKeySetting = new Setting(containerEl)
			.setName('Status key')
			.setDesc('Frontmatter key name for status.')
			.addText((text) =>
				text
					.setPlaceholder('status')
					.setValue(this.plugin.settings.statusKey)
					.onChange(async (value) => {
						this.plugin.settings.statusKey = value;
						await this.plugin.saveSettings();
					})
			);

		const statusStartSetting = new Setting(containerEl)
			.setName('Start value')
			.setDesc('Status value when timer starts (running).')
			.addText((text) =>
				text
					.setPlaceholder('in progress')
					.setValue(this.plugin.settings.statusValueStart)
					.onChange(async (value) => {
						this.plugin.settings.statusValueStart = value;
						await this.plugin.saveSettings();
					})
			);

		const statusStopSetting = new Setting(containerEl)
			.setName('Stop value')
			.setDesc('Status value when timer stops (paused).')
			.addText((text) =>
				text
					.setPlaceholder('pending')
					.setValue(this.plugin.settings.statusValueStop)
					.onChange(async (value) => {
						this.plugin.settings.statusValueStop = value;
						await this.plugin.saveSettings();
					})
			);

		const statusEndSetting = new Setting(containerEl)
			.setName('End value')
			.setDesc('Status value when timer ends (completed).')
			.addText((text) =>
				text
					.setPlaceholder('done')
					.setValue(this.plugin.settings.statusValueEnd)
					.onChange(async (value) => {
						this.plugin.settings.statusValueEnd = value;
						await this.plugin.saveSettings();
					})
			);

		const updateStatusVisibility = (enabled: boolean) => {
			[statusKeySetting, statusStartSetting, statusStopSetting, statusEndSetting]
				.forEach(s => { s.settingEl.style.display = enabled ? '' : 'none'; });
		};
		updateStatusVisibility(this.plugin.settings.statusEnabled);
	}

	private async loadWorkspaces(): Promise<void> {
		if (!this.plugin.settings.apiToken) {
			this.workspaces = [];
			return;
		}

		try {
			const api = new TogglApi(this.plugin.settings.apiToken);
			this.workspaces = await api.getWorkspaces();
		} catch (error) {
			console.error('Failed to load workspaces:', error);
			this.workspaces = [];
		}
	}
}
