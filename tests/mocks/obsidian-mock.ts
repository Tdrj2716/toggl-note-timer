import { vi } from 'vitest';

// Mock requestUrl function
export const requestUrl = vi.fn();

// Mock Notice class
export const Notice = vi.fn();

// Mock Plugin class
export class Plugin {
	app: unknown = {};
	manifest: unknown = {};

	loadData(): Promise<unknown> {
		return Promise.resolve({});
	}

	saveData(_data: unknown): Promise<void> {
		return Promise.resolve();
	}

	addSettingTab(_tab: unknown): void {}
	addRibbonIcon(_icon: string, _title: string, _callback: () => void): void {}
	addCommand(_command: unknown): void {}
	registerView(_type: string, _viewCreator: unknown): void {}
	registerInterval(_interval: number): void {}
}

// Mock TFile class
export class TFile {
	path: string = '';
	basename: string = '';
	extension: string = 'md';
	name: string = '';
	parent: unknown = null;
	vault: unknown = {};
	stat: unknown = {};
}

// Mock TAbstractFile class
export class TAbstractFile {
	path: string = '';
	name: string = '';
	vault: unknown = {};
	parent: unknown = null;
}

// Mock TFolder class
export class TFolder extends TAbstractFile {
	children: TAbstractFile[] = [];
	isRoot(): boolean {
		return false;
	}
}

// Mock App class
export class App {
	vault: unknown = {};
	workspace: unknown = {};
	metadataCache: unknown = {};
	fileManager: unknown = {};
}

// Mock ItemView class
export class ItemView {
	app: App;
	icon: string = '';
	leaf: unknown;
	containerEl: HTMLElement;

	constructor(leaf: unknown) {
		this.app = new App();
		this.leaf = leaf;
		this.containerEl = document.createElement('div');
	}

	getViewType(): string {
		return '';
	}

	getDisplayText(): string {
		return '';
	}

	getIcon(): string {
		return '';
	}

	onOpen(): Promise<void> {
		return Promise.resolve();
	}

	onClose(): Promise<void> {
		return Promise.resolve();
	}
}

// Mock PluginSettingTab class
export class PluginSettingTab {
	app: App;
	containerEl: HTMLElement;

	constructor(app: App, _plugin: Plugin) {
		this.app = app;
		this.containerEl = document.createElement('div');
	}

	display(): void {}
	hide(): void {}
}

// Mock Setting class
export class Setting {
	settingEl: HTMLElement;
	infoEl: HTMLElement;
	nameEl: HTMLElement;
	descEl: HTMLElement;
	controlEl: HTMLElement;

	constructor(_containerEl: HTMLElement) {
		this.settingEl = document.createElement('div');
		this.infoEl = document.createElement('div');
		this.nameEl = document.createElement('div');
		this.descEl = document.createElement('div');
		this.controlEl = document.createElement('div');
	}

	setName(_name: string): this {
		return this;
	}

	setDesc(_desc: string): this {
		return this;
	}

	addText(_callback: (text: unknown) => void): this {
		return this;
	}

	addTextArea(_callback: (textArea: unknown) => void): this {
		return this;
	}

	addToggle(_callback: (toggle: unknown) => void): this {
		return this;
	}

	addDropdown(_callback: (dropdown: unknown) => void): this {
		return this;
	}

	addButton(_callback: (button: unknown) => void): this {
		return this;
	}
}

// Mock WorkspaceLeaf
export class WorkspaceLeaf {
	view: unknown = null;

	getViewState(): unknown {
		return {};
	}

	setViewState(_state: unknown): Promise<void> {
		return Promise.resolve();
	}
}

// Export types for compatibility
export interface RequestUrlParam {
	url: string;
	method?: string;
	headers?: Record<string, string>;
	body?: string;
}

export interface RequestUrlResponse {
	status: number;
	headers: Record<string, string>;
	text: string;
	json: unknown;
	arrayBuffer: ArrayBuffer;
}
