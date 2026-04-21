import { describe, it, expect, vi, beforeEach, Mock } from 'vitest';
import { requestUrl, Notice } from 'obsidian';
import { TogglApi, TogglApiError } from '../../src/toggl-api';
import { FrontmatterManager } from '../../src/frontmatter';
import { EntryTitleGenerator } from '../../src/entry-title';
import { createMockApp, createMockTFile, createMockFileCache, setupProcessFrontMatterMock } from '../mocks/obsidian';
import {
	createDefaultSettings,
	createMockTimeEntry,
	createMockApiResponse,
} from '../mocks/fixtures';
import type { App, TFile } from 'obsidian';
import type { RunningState } from '../../src/types';

// Create a simplified mock of the plugin for testing timer lifecycle
class MockTimerController {
	api: TogglApi;
	frontmatterManager: FrontmatterManager;
	entryTitleGenerator: EntryTitleGenerator;
	runningState: RunningState;
	settings = createDefaultSettings();
	mockApp: ReturnType<typeof createMockApp>;

	constructor() {
		this.mockApp = createMockApp();
		this.api = new TogglApi(this.settings.apiToken);
		this.frontmatterManager = new FrontmatterManager(
			this.mockApp as unknown as App,
			this.settings
		);
		this.entryTitleGenerator = new EntryTitleGenerator(
			this.settings,
			this.frontmatterManager
		);
		this.runningState = {
			filePath: null,
			projectId: null,
			startTime: null,
			entryId: null,
		};
	}

	async startTimer(file: TFile, projectId?: number): Promise<void> {
		const title = await this.entryTitleGenerator.generateTitle(file);

		const entry = await this.api.startEntry(
			this.settings.workspaceId,
			title,
			projectId
		);

		this.runningState = {
			filePath: file.path,
			projectId: projectId ? projectId.toString() : null,
			startTime: entry.start,
			entryId: entry.id.toString(),
		};

		await this.frontmatterManager.onStart(file);
	}

	async stopTimer(): Promise<void> {
		if (!this.runningState.entryId) {
			throw new Error('No timer running');
		}

		try {
			await this.api.stopEntry(
				this.settings.workspaceId,
				parseInt(this.runningState.entryId)
			);
		} catch (error) {
			// Handle 404 - entry already stopped externally
			if (error instanceof TogglApiError && error.errorType === 'not_found') {
				console.log('Entry already stopped externally');
			} else {
				throw error;
			}
		}

		// Always update frontmatter and clear state
		if (this.runningState.filePath) {
			const file = this.mockApp.vault.getAbstractFileByPath(
				this.runningState.filePath
			);
			if (file) {
				await this.frontmatterManager.onStop(file as unknown as TFile);
			}
		}

		this.runningState = {
			filePath: null,
			projectId: null,
			startTime: null,
			entryId: null,
		};
	}

	async endTimer(): Promise<void> {
		if (!this.runningState.entryId) {
			throw new Error('No timer running');
		}

		const filePath = this.runningState.filePath;
		const projectId = this.runningState.projectId;

		try {
			await this.api.stopEntry(
				this.settings.workspaceId,
				parseInt(this.runningState.entryId)
			);
		} catch (error) {
			// Handle 404 - entry already stopped externally
			if (error instanceof TogglApiError && error.errorType === 'not_found') {
				console.log('Entry already stopped externally');
			} else {
				throw error;
			}
		}

		// Update frontmatter if file still exists
		if (filePath) {
			const file = this.mockApp.vault.getAbstractFileByPath(filePath);
			if (file) {
				const title = await this.entryTitleGenerator.generateTitle(
					file as unknown as TFile
				);
				// Calculate duration by description only
				const duration = await this.api.calculateDuration(
					title,
					this.settings.durationPeriodDays
				);
				await this.frontmatterManager.onEnd(file as unknown as TFile, duration);
			}
		}

		this.runningState = {
			filePath: null,
			projectId: null,
			startTime: null,
			entryId: null,
		};
	}
}

describe('Timer Lifecycle Integration', () => {
	let controller: MockTimerController;
	const mockRequestUrl = requestUrl as Mock;
	const mockNotice = Notice as Mock;

	beforeEach(() => {
		controller = new MockTimerController();
		vi.clearAllMocks();
	});

	describe('startTimer', () => {
		it('should start timer successfully', async () => {
			const mockEntry = createMockTimeEntry({
				id: 123456789,
				start: '2024-01-15T10:00:00Z',
			});
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(mockEntry));

			const mockFile = createMockTFile({
				path: 'projects/task.md',
				basename: 'task',
			});

			let capturedFrontmatter: Record<string, unknown> = {};
			controller.mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			await controller.startTimer(mockFile as unknown as TFile, 67890);

			// Verify API was called
			expect(mockRequestUrl).toHaveBeenCalledTimes(1);
			expect(mockRequestUrl).toHaveBeenCalledWith(
				expect.objectContaining({
					method: 'POST',
					url: expect.stringContaining('/time_entries'),
				})
			);

			// Verify running state was updated
			expect(controller.runningState.entryId).toBe('123456789');
			expect(controller.runningState.filePath).toBe('projects/task.md');
			expect(controller.runningState.projectId).toBe('67890');

			// Verify frontmatter was updated (only status, no toggl_project_id)
			expect(capturedFrontmatter['status']).toBe('in progress');
		});

		it('should not update state on API error', async () => {
			mockRequestUrl.mockResolvedValueOnce({ status: 500, json: {} });

			const mockFile = createMockTFile();

			await expect(
				controller.startTimer(mockFile as unknown as TFile, 67890)
			).rejects.toThrow(TogglApiError);

			// State should remain unchanged
			expect(controller.runningState.entryId).toBeNull();
			expect(controller.runningState.filePath).toBeNull();
		});

		it('should handle rate limiting', async () => {
			mockRequestUrl.mockResolvedValueOnce({ status: 429, json: {} });

			const mockFile = createMockTFile();

			try {
				await controller.startTimer(mockFile as unknown as TFile, 67890);
				expect.fail('Should have thrown');
			} catch (error) {
				expect(error).toBeInstanceOf(TogglApiError);
				expect((error as TogglApiError).isRateLimited).toBe(true);
			}

			// State should remain unchanged
			expect(controller.runningState.entryId).toBeNull();
		});

		it('should generate correct entry title with parent project', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				separatorType: 'slash',
			});
			controller.frontmatterManager.updateSettings(settings);
			controller.entryTitleGenerator.updateSettings(settings);
			controller.settings = settings;

			const mockEntry = createMockTimeEntry();
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(mockEntry));

			const mockFile = createMockTFile({
				path: 'projects/task.md',
				basename: 'SubTask',
			});

			// First call for getParentProject (via generateTitle)
			setupProcessFrontMatterMock(controller.mockApp, { project: 'MainProject' });
			// Second call for onStart
			controller.mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback({});
				}
			);

			await controller.startTimer(mockFile as unknown as TFile, 67890);

			// Verify the description in the API call
			const callArgs = mockRequestUrl.mock.calls[0][0];
			const body = JSON.parse(callArgs.body);
			expect(body.description).toBe('MainProject/SubTask');
		});
	});

	describe('stopTimer', () => {
		beforeEach(async () => {
			// Set up a running timer state
			controller.runningState = {
				filePath: 'projects/task.md',
				projectId: '67890',
				startTime: '2024-01-15T10:00:00Z',
				entryId: '123456789',
			};
		});

		it('should stop timer successfully', async () => {
			const stoppedEntry = createMockTimeEntry({
				duration: 3600,
				stop: '2024-01-15T11:00:00Z',
			});
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(stoppedEntry));

			const mockFile = createMockTFile({ path: 'projects/task.md' });
			controller.mockApp.vault.getAbstractFileByPath.mockReturnValueOnce(mockFile);

			let capturedFrontmatter: Record<string, unknown> = {};
			controller.mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			await controller.stopTimer();

			// Verify API was called
			expect(mockRequestUrl).toHaveBeenCalledWith(
				expect.objectContaining({
					method: 'PATCH',
					url: expect.stringContaining('/stop'),
				})
			);

			// Verify state was cleared
			expect(controller.runningState.entryId).toBeNull();
			expect(controller.runningState.filePath).toBeNull();

			// Verify frontmatter was updated
			expect(capturedFrontmatter['status']).toBe('pending');
		});

		it('should throw error when no timer running', async () => {
			controller.runningState = {
				filePath: null,
				projectId: null,
				startTime: null,
				entryId: null,
			};

			await expect(controller.stopTimer()).rejects.toThrow('No timer running');
		});

		it('should handle file deleted during timer', async () => {
			const stoppedEntry = createMockTimeEntry({ duration: 3600 });
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(stoppedEntry));

			controller.mockApp.vault.getAbstractFileByPath.mockReturnValueOnce(null);

			await controller.stopTimer();

			// State should still be cleared
			expect(controller.runningState.entryId).toBeNull();

			// Frontmatter should not be updated (file doesn't exist)
			expect(
				controller.mockApp.fileManager.processFrontMatter
			).not.toHaveBeenCalled();
		});

		it('should handle externally stopped entry (404)', async () => {
			mockRequestUrl.mockResolvedValueOnce({ status: 404, json: {} });

			const mockFile = createMockTFile({ path: 'projects/task.md' });
			controller.mockApp.vault.getAbstractFileByPath.mockReturnValueOnce(mockFile);

			let capturedFrontmatter: Record<string, unknown> = {};
			controller.mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			await controller.stopTimer();

			// State should be cleared
			expect(controller.runningState.entryId).toBeNull();

			// Frontmatter should still be updated
			expect(capturedFrontmatter['status']).toBe('pending');
		});

		it('should rethrow non-404 API errors', async () => {
			mockRequestUrl.mockResolvedValueOnce({ status: 500, json: {} });

			await expect(controller.stopTimer()).rejects.toThrow(TogglApiError);

			// State should NOT be cleared on non-404 error
			expect(controller.runningState.entryId).toBe('123456789');
		});
	});

	describe('endTimer', () => {
		beforeEach(async () => {
			controller.runningState = {
				filePath: 'projects/task.md',
				projectId: '67890',
				startTime: '2024-01-15T10:00:00Z',
				entryId: '123456789',
			};
		});

		it('should end timer and calculate duration', async () => {
			const stoppedEntry = createMockTimeEntry({ duration: 3600 });
			const timeEntries = [
				createMockTimeEntry({
					project_id: 67890,
					description: 'task',
					duration: 1800,
				}),
				createMockTimeEntry({
					project_id: 67890,
					description: 'task',
					duration: 3600,
				}),
			];

			mockRequestUrl
				.mockResolvedValueOnce(createMockApiResponse(stoppedEntry)) // stopEntry
				.mockResolvedValueOnce(createMockApiResponse(timeEntries)); // getTimeEntries

			const mockFile = createMockTFile({
				path: 'projects/task.md',
				basename: 'task',
			});
			controller.mockApp.vault.getAbstractFileByPath.mockReturnValue(mockFile);

			let capturedFrontmatter: Record<string, unknown> = {};
			controller.mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			await controller.endTimer();

			// Verify duration was calculated and frontmatter updated
			expect(capturedFrontmatter['duration']).toBe(5400); // 1800 + 3600
			expect(capturedFrontmatter['status']).toBe('done');

			// Verify state was cleared
			expect(controller.runningState.entryId).toBeNull();
		});

		it('should handle externally stopped entry (404) and still calculate duration', async () => {
			mockRequestUrl
				.mockResolvedValueOnce({ status: 404, json: {} }) // stopEntry - 404
				.mockResolvedValueOnce(
					createMockApiResponse([
						createMockTimeEntry({
							project_id: 67890,
							description: 'task',
							duration: 3600,
						}),
					])
				); // getTimeEntries

			const mockFile = createMockTFile({
				path: 'projects/task.md',
				basename: 'task',
			});
			controller.mockApp.vault.getAbstractFileByPath.mockReturnValue(mockFile);

			let capturedFrontmatter: Record<string, unknown> = {};
			controller.mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			await controller.endTimer();

			// Duration should still be calculated
			expect(capturedFrontmatter['duration']).toBe(3600);
			expect(capturedFrontmatter['status']).toBe('done');

			// State should be cleared
			expect(controller.runningState.entryId).toBeNull();
		});

		it('should throw error when no timer running', async () => {
			controller.runningState = {
				filePath: null,
				projectId: null,
				startTime: null,
				entryId: null,
			};

			await expect(controller.endTimer()).rejects.toThrow('No timer running');
		});

		it('should replace duration on second session (fix double-counting)', async () => {
			// Session 1: Work 1 hour
			const mockFile = createMockTFile({
				path: 'projects/task.md',
				basename: 'task',
			});
			controller.mockApp.vault.getAbstractFileByPath.mockReturnValue(mockFile);

			let capturedFrontmatter: Record<string, unknown> = {};
			controller.mockApp.fileManager.processFrontMatter.mockImplementation(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			const firstStoppedEntry = createMockTimeEntry({ duration: 3600 });
			const firstTimeEntries = [
				createMockTimeEntry({
					project_id: 67890,
					description: 'task',
					duration: 3600,
				}),
			];

			mockRequestUrl
				.mockResolvedValueOnce(createMockApiResponse(firstStoppedEntry))
				.mockResolvedValueOnce(createMockApiResponse(firstTimeEntries));

			await controller.endTimer();
			expect(capturedFrontmatter['duration']).toBe(3600);

			// Session 2: Work 30 min, total should be 5400 (not 9000)
			controller.runningState = {
				filePath: 'projects/task.md',
				projectId: '67890',
				startTime: '2024-01-15T12:00:00Z',
				entryId: '123456790',
			};

			const secondStoppedEntry = createMockTimeEntry({ duration: 1800 });
			const secondTimeEntries = [
				createMockTimeEntry({ project_id: 67890, description: 'task', duration: 3600 }),
				createMockTimeEntry({ project_id: 67890, description: 'task', duration: 1800 }),
			];

			mockRequestUrl
				.mockResolvedValueOnce(createMockApiResponse(secondStoppedEntry))
				.mockResolvedValueOnce(createMockApiResponse(secondTimeEntries));

			await controller.endTimer();

			// Should be 5400 (cumulative from Toggl), not 9000 (3600 + 5400)
			expect(capturedFrontmatter['duration']).toBe(5400);
		});

		it('should calculate duration when projectId is null', async () => {
			// Start with existing duration
			const mockFile = createMockTFile({
				path: 'projects/task.md',
				basename: 'task',
			});
			controller.mockApp.vault.getAbstractFileByPath.mockReturnValue(mockFile);

			let capturedFrontmatter: Record<string, unknown> = { duration: 7200 }; // 2 hours existing

			controller.mockApp.fileManager.processFrontMatter.mockImplementation(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			// Set up running state WITHOUT projectId
			controller.runningState = {
				filePath: 'projects/task.md',
				projectId: null,  // No project ID
				startTime: '2024-01-15T12:00:00Z',
				entryId: '123456789',
			};

			const stoppedEntry = createMockTimeEntry({ duration: 1800 });
			// Mock time entries response for calculateDuration
			const timeEntries = [
				createMockTimeEntry({
					project_id: null,
					description: 'task',
					duration: 3600,
				}),
				createMockTimeEntry({
					project_id: null,
					description: 'task',
					duration: 1800,
				}),
			];

			mockRequestUrl
				.mockResolvedValueOnce(createMockApiResponse(stoppedEntry))
				.mockResolvedValueOnce(createMockApiResponse(timeEntries));

			await controller.endTimer();

			// Duration should be calculated (3600 + 1800 = 5400)
			expect(capturedFrontmatter['duration']).toBe(5400);
			// Status should be updated to "done"
			expect(capturedFrontmatter['status']).toBe('done');
		});
	});

	describe('edge cases', () => {
		it('should handle empty frontmatter gracefully', async () => {
			const mockEntry = createMockTimeEntry();
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(mockEntry));

			const mockFile = createMockTFile();

			controller.mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback({});
				}
			);

			// Should not throw
			await controller.startTimer(mockFile as unknown as TFile, 67890);

			expect(controller.runningState.entryId).toBe(mockEntry.id.toString());
		});

		it('should handle special characters in project name', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				separatorType: 'slash',
			});
			controller.frontmatterManager.updateSettings(settings);
			controller.entryTitleGenerator.updateSettings(settings);
			controller.settings = settings;

			const mockEntry = createMockTimeEntry();
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(mockEntry));

			const mockFile = createMockTFile({ basename: 'Task #1' });

			// First call for getParentProject (via generateTitle)
			setupProcessFrontMatterMock(controller.mockApp, { project: 'Project & Co. (2024)' });
			// Second call for onStart
			controller.mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback({});
				}
			);

			await controller.startTimer(mockFile as unknown as TFile, 67890);

			const callArgs = mockRequestUrl.mock.calls[0][0];
			const body = JSON.parse(callArgs.body);
			expect(body.description).toBe('Project & Co. (2024)/Task #1');
		});

		it('should handle network error during start', async () => {
			mockRequestUrl.mockRejectedValueOnce(new Error('Network failure'));

			const mockFile = createMockTFile();

			try {
				await controller.startTimer(mockFile as unknown as TFile, 67890);
				expect.fail('Should have thrown');
			} catch (error) {
				expect(error).toBeInstanceOf(TogglApiError);
				expect((error as TogglApiError).errorType).toBe('network_error');
			}

			// State should not be updated
			expect(controller.runningState.entryId).toBeNull();
		});
	});
});
