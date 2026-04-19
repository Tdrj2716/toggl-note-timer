import { TogglNoteTimerSettings, TogglTimeEntry, TogglUser, TogglProject, TogglWorkspace } from '../../src/types';

export const createDefaultSettings = (overrides: Partial<TogglNoteTimerSettings> = {}): TogglNoteTimerSettings => ({
	apiToken: 'test-api-token',
	workspaceId: '12345',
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
	...overrides,
});

export const createMockTimeEntry = (overrides: Partial<TogglTimeEntry> = {}): TogglTimeEntry => ({
	id: 123456789,
	workspace_id: 12345,
	project_id: 67890,
	description: 'Test Entry',
	start: '2024-01-15T10:00:00Z',
	stop: null,
	duration: -1,
	tags: [],
	...overrides,
});

export const createMockUser = (overrides: Partial<TogglUser> = {}): TogglUser => ({
	id: 111111,
	email: 'test@example.com',
	fullname: 'Test User',
	default_workspace_id: 12345,
	...overrides,
});

export const createMockProject = (overrides: Partial<TogglProject> = {}): TogglProject => ({
	id: 67890,
	name: 'Test Project',
	workspace_id: 12345,
	color: '#ff0000',
	active: true,
	...overrides,
});

export const createMockWorkspace = (overrides: Partial<TogglWorkspace> = {}): TogglWorkspace => ({
	id: 12345,
	name: 'Test Workspace',
	...overrides,
});

// Mock API response
export const createMockApiResponse = <T>(data: T, status: number = 200) => ({
	status,
	json: data,
});
