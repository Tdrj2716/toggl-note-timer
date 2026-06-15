// Separator type for entry title generation
export type SeparatorType = 'none' | 'space' | 'slash' | 'custom';

// Duration unit type for frontmatter storage
export type DurationUnit = 'second' | 'minute' | 'hour';

// Plugin settings interface
export interface TogglNoteTimerSettings {
	// Toggl API settings
	apiToken: string;
	workspaceId: string;

	// Folder settings
	folderRestrictionEnabled: boolean;
	targetFolder: string;

	// Parent project settings
	parentProjectEnabled: boolean;
	parentProjectKey: string;
	separatorType: SeparatorType;
	customSeparator: string;

	// Duration settings
	durationPeriodDays: number;
	durationKey: string;
	durationUnit: DurationUnit;

	// Sync settings
	syncIntervalMinutes: number;

	// Status frontmatter settings
	statusEnabled: boolean;
	statusKey: string;
	statusValueStart: string;
	statusValueStop: string;
	statusValueEnd: string;
}

// Default settings
export const DEFAULT_SETTINGS: TogglNoteTimerSettings = {
	apiToken: '',
	workspaceId: '',
	folderRestrictionEnabled: false,
	targetFolder: '',
	parentProjectEnabled: false,
	parentProjectKey: 'project',
	separatorType: 'slash',
	customSeparator: '',
	durationPeriodDays: 7,
	durationKey: 'duration',
	durationUnit: 'second',
	syncIntervalMinutes: 3,
	statusEnabled: true,
	statusKey: 'status',
	statusValueStart: 'in progress',
	statusValueStop: 'pending',
	statusValueEnd: 'done',
};

// Running state stored locally
export interface RunningState {
	filePath: string | null;
	projectId: string | null;
	startTime: string | null; // ISO8601
	entryId: string | null;
	description: string | null;
}

// Toggl API types
export interface TogglWorkspace {
	id: number;
	name: string;
}

export interface TogglProject {
	id: number;
	name: string;
	workspace_id: number;
	color: string;
	active: boolean;
}

export interface TogglTimeEntry {
	id: number;
	workspace_id: number;
	project_id: number | null;
	description: string | null;
	start: string; // ISO8601
	stop: string | null; // ISO8601, null if running
	duration: number; // seconds, negative if running
	tags: string[];
}

export interface TogglUser {
	id: number;
	email: string;
	fullname: string;
	default_workspace_id: number;
}
