import { requestUrl, RequestUrlParam } from 'obsidian';
import {
	TogglWorkspace,
	TogglProject,
	TogglTimeEntry,
	TogglUser,
} from './types';

const TOGGL_API_BASE = 'https://api.track.toggl.com/api/v9';

export type TogglApiErrorType =
	| 'rate_limited'
	| 'unauthorized'
	| 'not_found'
	| 'server_error'
	| 'network_error'
	| 'unknown';

export class TogglApiError extends Error {
	public readonly errorType: TogglApiErrorType;

	constructor(
		message: string,
		public statusCode: number,
		public isRateLimited: boolean = false
	) {
		super(message);
		this.name = 'TogglApiError';
		this.errorType = this.determineErrorType(statusCode);
	}

	private determineErrorType(statusCode: number): TogglApiErrorType {
		if (statusCode === 429 || statusCode === 402) return 'rate_limited';
		if (statusCode === 401 || statusCode === 403) return 'unauthorized';
		if (statusCode === 404) return 'not_found';
		if (statusCode >= 500) return 'server_error';
		if (statusCode === 0) return 'network_error';
		return 'unknown';
	}

	getUserFriendlyMessage(): string {
		switch (this.errorType) {
			case 'rate_limited':
				return 'API rate limit exceeded. Please wait a few minutes before trying again.';
			case 'unauthorized':
				return 'Invalid API token. Please check your Toggl API token in settings.';
			case 'not_found':
				return 'Resource not found. The entry may have been deleted.';
			case 'server_error':
				return 'Toggl server error. Please try again later.';
			case 'network_error':
				return 'Network error. Please check your internet connection.';
			default:
				return `An error occurred: ${this.message}`;
		}
	}
}

export class TogglApi {
	private apiToken: string;

	constructor(apiToken: string) {
		this.apiToken = apiToken;
	}

	private getAuthHeader(): string {
		const credentials = `${this.apiToken}:api_token`;
		return 'Basic ' + btoa(credentials);
	}

	private async request<T>(
		method: string,
		endpoint: string,
		body?: object
	): Promise<T> {
		const params: RequestUrlParam = {
			url: `${TOGGL_API_BASE}${endpoint}`,
			method: method,
			headers: {
				'Authorization': this.getAuthHeader(),
				'Content-Type': 'application/json',
			},
		};

		if (body) {
			params.body = JSON.stringify(body);
		}

		try {
			const response = await requestUrl(params);

			if (response.status === 429 || response.status === 402) {
				throw new TogglApiError(
					'API rate limit exceeded',
					response.status,
					true
				);
			}

			if (response.status === 401 || response.status === 403) {
				throw new TogglApiError(
					'Authentication failed',
					response.status
				);
			}

			if (response.status === 404) {
				throw new TogglApiError(
					'Resource not found',
					response.status
				);
			}

			if (response.status >= 500) {
				throw new TogglApiError(
					'Server error',
					response.status
				);
			}

			if (response.status >= 400) {
				throw new TogglApiError(
					`Request failed: ${response.status}`,
					response.status
				);
			}

			return response.json as T;
		} catch (error) {
			if (error instanceof TogglApiError) {
				throw error;
			}
			throw new TogglApiError(
				error instanceof Error ? error.message : 'Unknown network error',
				0
			);
		}
	}

	// Get current user info
	async getMe(): Promise<TogglUser> {
		return this.request<TogglUser>('GET', '/me');
	}

	// Get all workspaces for the user
	async getWorkspaces(): Promise<TogglWorkspace[]> {
		return this.request<TogglWorkspace[]>('GET', '/workspaces');
	}

	// Get projects for a workspace
	async getProjects(workspaceId: string): Promise<TogglProject[]> {
		const projects = await this.request<TogglProject[]>(
			'GET',
			`/workspaces/${workspaceId}/projects`
		);
		// Filter to only active projects
		return projects.filter((p) => p.active);
	}

	// Get current running time entry
	async getCurrentEntry(): Promise<TogglTimeEntry | null> {
		const entry = await this.request<TogglTimeEntry | null>(
			'GET',
			'/me/time_entries/current'
		);
		return entry;
	}

	// Start a new time entry
	async startEntry(
		workspaceId: string,
		description: string,
		projectId?: number
	): Promise<TogglTimeEntry> {
		const now = new Date();
		const body: {
			created_with: string;
			description: string;
			start: string;
			duration: number;
			workspace_id: number;
			project_id?: number;
		} = {
			created_with: 'obsidian-toggl-note-timer',
			description: description,
			start: now.toISOString(),
			duration: -1, // Negative duration means running
			workspace_id: parseInt(workspaceId),
		};

		if (projectId) {
			body.project_id = projectId;
		}

		return this.request<TogglTimeEntry>(
			'POST',
			`/workspaces/${workspaceId}/time_entries`,
			body
		);
	}

	// Stop a running time entry
	async stopEntry(
		workspaceId: string,
		entryId: number
	): Promise<TogglTimeEntry> {
		return this.request<TogglTimeEntry>(
			'PATCH',
			`/workspaces/${workspaceId}/time_entries/${entryId}/stop`
		);
	}

	// Update a running time entry's project and start time
	async updateEntry(
		workspaceId: string,
		entryId: number,
		updates: { project_id: number | null; start: string; description: string | null }
	): Promise<TogglTimeEntry> {
		return this.request<TogglTimeEntry>(
			'PUT',
			`/workspaces/${workspaceId}/time_entries/${entryId}`,
			{
				workspace_id: parseInt(workspaceId),
				project_id: updates.project_id,
				start: updates.start,
				description: updates.description,
				duration: -1,
				created_with: 'obsidian-toggl-note-timer',
			}
		);
	}

	// Get time entries for duration calculation
	async getTimeEntries(
		startDate: Date,
		endDate: Date
	): Promise<TogglTimeEntry[]> {
		const start = startDate.toISOString();
		const end = endDate.toISOString();
		return this.request<TogglTimeEntry[]>(
			'GET',
			`/me/time_entries?start_date=${encodeURIComponent(start)}&end_date=${encodeURIComponent(end)}`
		);
	}

	// Calculate total duration for a specific description
	async calculateDuration(
		description: string,
		periodDays: number
	): Promise<number> {
		const endDate = new Date();
		const startDate = new Date();
		startDate.setDate(startDate.getDate() - periodDays);

		const entries = await this.getTimeEntries(startDate, endDate);

		// Filter entries by description only, sum up durations
		const totalSeconds = entries
			.filter(
				(entry) =>
					entry.description === description &&
					entry.duration > 0 // Only completed entries
			)
			.reduce((sum, entry) => sum + entry.duration, 0);

		return totalSeconds;
	}

	// Validate API token by attempting to get user info
	async validateToken(): Promise<boolean> {
		try {
			await this.getMe();
			return true;
		} catch {
			return false;
		}
	}
}
