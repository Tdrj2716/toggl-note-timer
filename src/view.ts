import { ItemView, WorkspaceLeaf, TFile, normalizePath, setIcon } from 'obsidian';
import TogglNoteTimerPlugin from './main';
import { TogglProject } from './types';

export const VIEW_TYPE_TOGGL_TIMER = 'toggl-note-timer-view';

export class TogglNoteTimerView extends ItemView {
	plugin: TogglNoteTimerPlugin;

	// UI elements
	private rootEl: HTMLElement | null = null;
	private fileNameEl: HTMLElement | null = null;
	private parentProjectEl: HTMLElement | null = null;
	private warningEl: HTMLElement | null = null;
	private timerDisplayEl: HTMLElement | null = null;
	private startButton: HTMLButtonElement | null = null;
	private stopButton: HTMLButtonElement | null = null;
	private endButton: HTMLButtonElement | null = null;

	// State
	private selectedProjectId: string = '';
	private timerInterval: number | null = null;

	constructor(leaf: WorkspaceLeaf, plugin: TogglNoteTimerPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return VIEW_TYPE_TOGGL_TIMER;
	}

	getDisplayText(): string {
		return 'Toggl Note Timer';
	}

	getIcon(): string {
		return this.plugin.getIcon();
	}

	async onOpen(): Promise<void> {
		this.rootEl = this.contentEl;
		this.rootEl.empty();
		this.rootEl.addClass('toggl-note-timer-view');

		// Register for active file changes
		this.registerEvent(
			this.app.workspace.on('active-leaf-change', async () => {
				await this.updateCurrentFile();
			})
		);

		// Register for metadata (frontmatter) changes
		this.registerEvent(
			this.app.metadataCache.on('changed', async (file) => {
				// Only update if the changed file is the currently active file
				const activeFile = this.app.workspace.getActiveFile();
				if (activeFile && file.path === activeFile.path) {
					await this.updateCurrentFile();
				}
			})
		);

		// Initial render
		await this.render();
	}

	async onClose(): Promise<void> {
		this.stopTimerDisplay();
	}

	private async render(): Promise<void> {
		if (!this.rootEl) return;
		this.rootEl.empty();

		const isRunning = this.plugin.runningState.entryId !== null;

		if (isRunning) {
			await this.renderRunningState();
		} else {
			await this.renderIdleState();
		}
	}

	private async renderIdleState(): Promise<void> {
		if (!this.rootEl) return;
		// Header
		this.rootEl.createEl('h4', { text: 'Toggl Note Timer' });

		// Project selection (stacked: label above custom dropdown)
		const projectSection = this.rootEl.createDiv({ cls: 'toggl-project-section' });
		projectSection.createEl('div', { text: 'Toggl Project', cls: 'toggl-section-label' });
		this.renderProjectDropdown(projectSection);

		// Current file display
		const fileSection = this.rootEl.createDiv({ cls: 'toggl-info-item' });
		fileSection.createEl('span', { text: 'Current file: ', cls: 'toggl-info-label' });
		this.fileNameEl = fileSection.createEl('span', { cls: 'toggl-info-value' });

		// Parent project display
		if (this.plugin.settings.parentProjectEnabled) {
			const parentSection = this.rootEl.createDiv({ cls: 'toggl-info-item' });
			parentSection.createEl('span', { text: 'Parent item: ', cls: 'toggl-info-label' });
			this.parentProjectEl = parentSection.createEl('span', { cls: 'toggl-info-value' });
		}

		// Warning area
		this.warningEl = this.rootEl.createDiv({ cls: 'toggl-warning' });

		// Buttons
		const buttonSection = this.rootEl.createDiv({ cls: 'toggl-button-section' });
		this.startButton = this.createActionButton(
			buttonSection,
			'play', 'Start', 'mod-cta',
			() => this.handleStart()
		);
		this.endButton = this.createActionButton(
			buttonSection,
			'check-circle', 'Finish', '',
			() => this.handleFinishIdle()
		);

		// Update current file display
		await this.updateCurrentFile();
	}

	private async renderRunningState(): Promise<void> {
		if (!this.rootEl) return;
		const state = this.plugin.runningState;

		// Header
		this.rootEl.createEl('h4', { text: 'Toggl Note Timer' });

		// Timer display
		this.timerDisplayEl = this.rootEl.createDiv({ cls: 'toggl-timer-display' });
		this.startTimerDisplay();

		// Current project
		const projectInfo = this.rootEl.createDiv({ cls: 'toggl-info-item' });
		projectInfo.createEl('span', { text: 'Toggl Project: ', cls: 'toggl-info-label' });
		const project = state.projectId
			? this.plugin.getProjectById(parseInt(state.projectId))
			: null;
		projectInfo.createEl('span', {
			text: project?.name || 'No project',
			cls: 'toggl-info-value',
		});

		// Current file
		const fileInfo = this.rootEl.createDiv({ cls: 'toggl-info-item' });
		fileInfo.createEl('span', { text: 'Current file: ', cls: 'toggl-info-label' });
		const fileName = state.filePath?.split('/').pop() || 'Unknown';
		fileInfo.createEl('span', { text: fileName, cls: 'toggl-info-value' });

		// Parent project display (fixed to running file)
		if (this.plugin.settings.parentProjectEnabled && state.filePath) {
			const parentSection = this.rootEl.createDiv({ cls: 'toggl-info-item' });
			parentSection.createEl('span', { text: 'Parent item: ', cls: 'toggl-info-label' });
			const parentProjectEl = parentSection.createEl('span', { cls: 'toggl-info-value' });

			// Get parent file from the running file (not active file)
			const runningFile = this.app.vault.getAbstractFileByPath(state.filePath);
			if (runningFile instanceof TFile && this.plugin.frontmatterManager) {
				const parentProject = await this.plugin.frontmatterManager.getParentProject(runningFile);
				parentProjectEl.setText(parentProject || '(not set)');
			} else {
				parentProjectEl.setText('(not set)');
			}
		}

		// Buttons
		const buttonSection = this.rootEl.createDiv({ cls: 'toggl-button-section' });
		this.stopButton = this.createActionButton(
			buttonSection,
			'pause', 'Stop', '',
			() => this.handleStop()
		);
		this.endButton = this.createActionButton(
			buttonSection,
			'check-circle', 'Finish', 'mod-cta',
			() => this.handleEnd()
		);
	}

	private async updateCurrentFile(): Promise<void> {
		const activeFile = this.app.workspace.getActiveFile();
		const canStart = this.canStartTimer(activeFile);
		const isRunning = this.plugin.runningState.entryId !== null;

		if (this.fileNameEl) {
			if (activeFile && activeFile.extension === 'md') {
				this.fileNameEl.setText(activeFile.basename);
			} else {
				this.fileNameEl.setText('No markdown file selected');
			}
		}

		// Update parent project display only when NOT running
		// (when running, parent file is fixed to the running file)
		if (!isRunning && this.parentProjectEl && activeFile && this.plugin.frontmatterManager) {
			const parentProject = await this.plugin.frontmatterManager.getParentProject(activeFile);
			if (parentProject) {
				this.parentProjectEl.setText(parentProject);
			} else {
				this.parentProjectEl.setText('(not set)');
			}
		}

		if (this.warningEl) {
			this.warningEl.empty();
			if (!canStart.allowed && canStart.reason) {
				this.warningEl.createEl('div', {
					text: `⚠️ ${canStart.reason}`,
					cls: 'toggl-warning-message',
				});
			}
		}

		this.updateStartButton();
	}

	private canStartTimer(file: TFile | null): { allowed: boolean; reason?: string } {
		// Check if file is selected and is markdown
		if (!file || file.extension !== 'md') {
			return { allowed: false, reason: 'Please select a markdown file to track time.' };
		}

		// Check folder restriction
		if (this.plugin.settings.folderRestrictionEnabled) {
			const targetFolder = normalizePath(this.plugin.settings.targetFolder);
			if (targetFolder && !file.path.startsWith(targetFolder)) {
				return {
					allowed: false,
					reason: `This file cannot be tracked due to folder restriction settings. Only files in "${targetFolder}" can be tracked.`,
				};
			}
		}

		return { allowed: true };
	}

	private updateStartButton(): void {
		const activeFile = this.app.workspace.getActiveFile();
		const canStart = this.canStartTimer(activeFile);

		if (this.startButton) this.startButton.disabled = !canStart.allowed;
		if (this.endButton) this.endButton.disabled = !canStart.allowed;
	}

	private async handleStart(): Promise<void> {
		const activeFile = this.app.workspace.getActiveFile();
		if (!activeFile) return;

		const projectId = this.selectedProjectId ? parseInt(this.selectedProjectId) : undefined;

		try {
			await this.plugin.startTimer(activeFile, projectId);
			await this.render();
		} catch (error) {
			console.error('Failed to start timer:', error);
		}
	}

	private async handleStop(): Promise<void> {
		try {
			await this.plugin.stopTimer();
			this.stopTimerDisplay();
			await this.render();
		} catch (error) {
			console.error('Failed to stop timer:', error);
		}
	}

	private async handleEnd(): Promise<void> {
		try {
			await this.plugin.endTimer();
			this.stopTimerDisplay();
			await this.render();
		} catch (error) {
			console.error('Failed to end timer:', error);
		}
	}

	private startTimerDisplay(): void {
		this.updateTimerDisplay();
		this.timerInterval = window.setInterval(() => {
			this.updateTimerDisplay();
		}, 1000);
	}

	private stopTimerDisplay(): void {
		if (this.timerInterval !== null) {
			window.clearInterval(this.timerInterval);
			this.timerInterval = null;
		}
	}

	private updateTimerDisplay(): void {
		if (!this.timerDisplayEl || !this.plugin.runningState.startTime) return;

		const startTime = new Date(this.plugin.runningState.startTime);
		const now = new Date();
		const diffMs = now.getTime() - startTime.getTime();
		const diffSeconds = Math.floor(diffMs / 1000);

		const hours = Math.floor(diffSeconds / 3600);
		const minutes = Math.floor((diffSeconds % 3600) / 60);
		const seconds = diffSeconds % 60;

		const formatted = `⏱ ${hours.toString().padStart(2, '0')}:${minutes
			.toString()
			.padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

		this.timerDisplayEl.setText(formatted);
	}

	private createActionButton(
		container: HTMLElement,
		icon: string,
		label: string,
		cls: string,
		onClick: () => void
	): HTMLButtonElement {
		const btn = container.createEl('button', { cls: `toggl-action-button${cls ? ' ' + cls : ''}` });
		const mainRow = btn.createDiv({ cls: 'toggl-button-main' });
		setIcon(mainRow, icon);
		mainRow.createSpan({ text: label, cls: 'toggl-button-label' });
		btn.addEventListener('click', onClick);
		return btn;
	}

	private async handleFinishIdle(): Promise<void> {
		const activeFile = this.app.workspace.getActiveFile();
		if (!activeFile) return;
		try {
			await this.plugin.writeFileDuration(activeFile);
		} catch (error) {
			console.error('Failed to write duration:', error);
		}
	}

	private renderProjectDropdown(container: HTMLElement): void {
		const wrap = container.createDiv({ cls: 'toggl-project-select' });
		const trigger = wrap.createDiv({ cls: 'toggl-project-select-trigger' });
		const menu = wrap.createDiv({ cls: 'toggl-project-select-menu' });
		menu.style.display = 'none';

		let selectedOptionEl: HTMLElement | null = null;

		const renderTrigger = (projectId: string) => {
			trigger.empty();
			const project = this.plugin.projects.find(p => p.id.toString() === projectId);
			if (project) {
				const dot = trigger.createSpan({ cls: 'toggl-project-dot' });
				dot.style.backgroundColor = project.color;
				trigger.createSpan({ text: project.name, cls: 'toggl-project-select-text' });
			} else {
				trigger.createSpan({ text: 'Select a project...', cls: 'toggl-project-select-text toggl-project-placeholder' });
			}
			trigger.createSpan({ cls: 'toggl-project-chevron', text: '▾' });
		};

		const selectOption = (optionEl: HTMLElement, value: string) => {
			if (selectedOptionEl) selectedOptionEl.removeClass('is-selected');
			selectedOptionEl = optionEl;
			optionEl.addClass('is-selected');
			this.selectedProjectId = value;
			renderTrigger(value);
			menu.style.display = 'none';
			this.updateStartButton();
		};

		// Empty option
		const emptyOption = menu.createDiv({ cls: 'toggl-project-option' });
		emptyOption.createSpan({ text: 'No project', cls: 'toggl-project-select-text toggl-project-placeholder' });
		emptyOption.addEventListener('click', () => selectOption(emptyOption, ''));
		if (this.selectedProjectId === '') {
			selectedOptionEl = emptyOption;
			emptyOption.addClass('is-selected');
		}

		for (const project of this.plugin.projects) {
			const option = menu.createDiv({ cls: 'toggl-project-option' });
			const dot = option.createSpan({ cls: 'toggl-project-dot' });
			dot.style.backgroundColor = project.color;
			option.createSpan({ text: project.name, cls: 'toggl-project-select-text' });
			option.addEventListener('click', () => selectOption(option, project.id.toString()));
			if (this.selectedProjectId === project.id.toString()) {
				selectedOptionEl = option;
				option.addClass('is-selected');
			}
		}

		// Toggle menu open/closed
		let outsideHandler: ((e: MouseEvent) => void) | null = null;

		trigger.addEventListener('click', (e) => {
			e.stopPropagation();
			const isOpen = menu.style.display !== 'none';
			if (isOpen) {
				menu.style.display = 'none';
				if (outsideHandler) {
					document.removeEventListener('click', outsideHandler);
					outsideHandler = null;
				}
			} else {
				menu.style.display = 'block';
				outsideHandler = (ev: MouseEvent) => {
					if (!wrap.contains(ev.target as Node)) {
						menu.style.display = 'none';
						document.removeEventListener('click', outsideHandler!);
						outsideHandler = null;
					}
				};
				document.addEventListener('click', outsideHandler);
			}
		});

		renderTrigger(this.selectedProjectId);
	}

	// Public method to refresh the view
	public async refresh(): Promise<void> {
		await this.render();
	}
}
