import { describe, it, expect, vi, beforeEach, Mock } from 'vitest';
import { requestUrl } from 'obsidian';
import { TogglApi, TogglApiError } from '../../src/toggl-api';
import {
	createMockTimeEntry,
	createMockUser,
	createMockProject,
	createMockWorkspace,
	createMockApiResponse,
} from '../mocks/fixtures';

describe('TogglApi', () => {
	let api: TogglApi;
	const mockRequestUrl = requestUrl as Mock;

	beforeEach(() => {
		api = new TogglApi('test-api-token');
		vi.clearAllMocks();
	});

	describe('getAuthHeader', () => {
		it('should generate correct Basic auth header', async () => {
			const mockUser = createMockUser();
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(mockUser));

			await api.getMe();

			expect(mockRequestUrl).toHaveBeenCalledWith(
				expect.objectContaining({
					headers: expect.objectContaining({
						Authorization: expect.stringMatching(/^Basic /),
					}),
				})
			);

			// Verify the auth header is correctly encoded
			const expectedAuth = 'Basic ' + btoa('test-api-token:api_token');
			expect(mockRequestUrl).toHaveBeenCalledWith(
				expect.objectContaining({
					headers: expect.objectContaining({
						Authorization: expectedAuth,
					}),
				})
			);
		});
	});

	describe('getMe', () => {
		it('should return user info on success', async () => {
			const mockUser = createMockUser();
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(mockUser));

			const result = await api.getMe();

			expect(result).toEqual(mockUser);
			expect(mockRequestUrl).toHaveBeenCalledWith(
				expect.objectContaining({
					url: 'https://api.track.toggl.com/api/v9/me',
					method: 'GET',
				})
			);
		});

		it('should throw TogglApiError on 401', async () => {
			mockRequestUrl.mockResolvedValueOnce({ status: 401, json: {} });

			try {
				await api.getMe();
				expect.fail('Should have thrown');
			} catch (error) {
				expect(error).toBeInstanceOf(TogglApiError);
				expect((error as TogglApiError).statusCode).toBe(401);
				expect((error as TogglApiError).errorType).toBe('unauthorized');
			}
		});
	});

	describe('getWorkspaces', () => {
		it('should return workspaces on success', async () => {
			const mockWorkspaces = [createMockWorkspace()];
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(mockWorkspaces));

			const result = await api.getWorkspaces();

			expect(result).toEqual(mockWorkspaces);
		});
	});

	describe('getProjects', () => {
		it('should return only active projects', async () => {
			const activeProject = createMockProject({ active: true });
			const inactiveProject = createMockProject({ id: 99999, active: false });
			mockRequestUrl.mockResolvedValueOnce(
				createMockApiResponse([activeProject, inactiveProject])
			);

			const result = await api.getProjects('12345');

			expect(result).toHaveLength(1);
			expect(result[0]).toEqual(activeProject);
		});
	});

	describe('getCurrentEntry', () => {
		it('should return running entry', async () => {
			const mockEntry = createMockTimeEntry({ duration: -1, stop: null });
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(mockEntry));

			const result = await api.getCurrentEntry();

			expect(result).toEqual(mockEntry);
		});

		it('should return null when no entry is running', async () => {
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(null));

			const result = await api.getCurrentEntry();

			expect(result).toBeNull();
		});
	});

	describe('startEntry', () => {
		it('should start entry with projectId', async () => {
			const mockEntry = createMockTimeEntry();
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(mockEntry));

			const result = await api.startEntry('12345', 'Test Description', 67890);

			expect(result).toEqual(mockEntry);
			expect(mockRequestUrl).toHaveBeenCalledWith(
				expect.objectContaining({
					url: 'https://api.track.toggl.com/api/v9/workspaces/12345/time_entries',
					method: 'POST',
					body: expect.stringContaining('"project_id":67890'),
				})
			);
		});

		it('should start entry without projectId', async () => {
			const mockEntry = createMockTimeEntry({ project_id: null });
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(mockEntry));

			const result = await api.startEntry('12345', 'Test Description');

			expect(result).toEqual(mockEntry);
			const callArgs = mockRequestUrl.mock.calls[0][0];
			const body = JSON.parse(callArgs.body);
			expect(body.project_id).toBeUndefined();
		});

		it('should include correct body fields', async () => {
			const mockEntry = createMockTimeEntry();
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(mockEntry));

			await api.startEntry('12345', 'Test Description', 67890);

			const callArgs = mockRequestUrl.mock.calls[0][0];
			const body = JSON.parse(callArgs.body);
			expect(body).toMatchObject({
				created_with: 'obsidian-toggl-note-timer',
				description: 'Test Description',
				duration: -1,
				workspace_id: 12345,
				project_id: 67890,
			});
			expect(body.start).toBeDefined();
		});
	});

	describe('stopEntry', () => {
		it('should stop entry on success', async () => {
			const mockEntry = createMockTimeEntry({
				duration: 3600,
				stop: '2024-01-15T11:00:00Z',
			});
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(mockEntry));

			const result = await api.stopEntry('12345', 123456789);

			expect(result).toEqual(mockEntry);
			expect(mockRequestUrl).toHaveBeenCalledWith(
				expect.objectContaining({
					url: 'https://api.track.toggl.com/api/v9/workspaces/12345/time_entries/123456789/stop',
					method: 'PATCH',
				})
			);
		});

		it('should throw TogglApiError on 404 (already stopped)', async () => {
			mockRequestUrl.mockResolvedValueOnce({ status: 404, json: {} });

			try {
				await api.stopEntry('12345', 123456789);
				expect.fail('Should have thrown');
			} catch (error) {
				expect(error).toBeInstanceOf(TogglApiError);
				expect((error as TogglApiError).statusCode).toBe(404);
				expect((error as TogglApiError).errorType).toBe('not_found');
			}
		});
	});

	describe('getTimeEntries', () => {
		it('should return time entries for date range', async () => {
			const entries = [
				createMockTimeEntry({ id: 1 }),
				createMockTimeEntry({ id: 2 }),
			];
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(entries));

			const startDate = new Date('2024-01-01');
			const endDate = new Date('2024-01-15');
			const result = await api.getTimeEntries(startDate, endDate);

			expect(result).toEqual(entries);
			expect(mockRequestUrl).toHaveBeenCalledWith(
				expect.objectContaining({
					url: expect.stringContaining('start_date='),
				})
			);
		});
	});

	describe('calculateDuration', () => {
		it('should calculate total duration for matching entries', async () => {
			const entries = [
				createMockTimeEntry({
					project_id: 67890,
					description: 'Test',
					duration: 1800,
				}),
				createMockTimeEntry({
					project_id: 67890,
					description: 'Test',
					duration: 3600,
				}),
				createMockTimeEntry({
					project_id: 67890,
					description: 'Other',
					duration: 900,
				}),
				createMockTimeEntry({
					project_id: 99999,
					description: 'Test',
					duration: 600,
				}),
			];
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(entries));

			const result = await api.calculateDuration('Test', 7);

			expect(result).toBe(6000); // 1800 + 3600 + 600 (all 'Test' entries regardless of project)
		});

		it('should exclude running entries (negative duration)', async () => {
			const entries = [
				createMockTimeEntry({
					project_id: 67890,
					description: 'Test',
					duration: 1800,
				}),
				createMockTimeEntry({
					project_id: 67890,
					description: 'Test',
					duration: -1,
				}),
			];
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(entries));

			const result = await api.calculateDuration('Test', 7);

			expect(result).toBe(1800);
		});
	});

	describe('validateToken', () => {
		it('should return true for valid token', async () => {
			const mockUser = createMockUser();
			mockRequestUrl.mockResolvedValueOnce(createMockApiResponse(mockUser));

			const result = await api.validateToken();

			expect(result).toBe(true);
		});

		it('should return false for invalid token', async () => {
			mockRequestUrl.mockResolvedValueOnce({ status: 401, json: {} });

			const result = await api.validateToken();

			expect(result).toBe(false);
		});
	});

	describe('error handling', () => {
		it('should throw TogglApiError with isRateLimited for 429', async () => {
			mockRequestUrl.mockResolvedValueOnce({ status: 429, json: {} });

			try {
				await api.getMe();
				expect.fail('Should have thrown');
			} catch (error) {
				expect(error).toBeInstanceOf(TogglApiError);
				expect((error as TogglApiError).isRateLimited).toBe(true);
				expect((error as TogglApiError).statusCode).toBe(429);
			}
		});

		it('should throw TogglApiError with isRateLimited for 402', async () => {
			mockRequestUrl.mockResolvedValueOnce({ status: 402, json: {} });

			try {
				await api.getMe();
				expect.fail('Should have thrown');
			} catch (error) {
				expect(error).toBeInstanceOf(TogglApiError);
				expect((error as TogglApiError).isRateLimited).toBe(true);
			}
		});

		it('should throw TogglApiError with statusCode 0 for network errors', async () => {
			mockRequestUrl.mockRejectedValueOnce(new Error('Network failure'));

			try {
				await api.getMe();
				expect.fail('Should have thrown');
			} catch (error) {
				expect(error).toBeInstanceOf(TogglApiError);
				expect((error as TogglApiError).statusCode).toBe(0);
				expect((error as TogglApiError).errorType).toBe('network_error');
			}
		});

		it('should re-throw TogglApiError as-is', async () => {
			const originalError = new TogglApiError('Original', 500);
			mockRequestUrl.mockRejectedValueOnce(originalError);

			try {
				await api.getMe();
				expect.fail('Should have thrown');
			} catch (error) {
				expect(error).toBe(originalError);
			}
		});

		it('should throw TogglApiError for server error (500)', async () => {
			mockRequestUrl.mockResolvedValueOnce({ status: 500, json: {} });

			try {
				await api.getMe();
				expect.fail('Should have thrown');
			} catch (error) {
				expect(error).toBeInstanceOf(TogglApiError);
				expect((error as TogglApiError).statusCode).toBe(500);
				expect((error as TogglApiError).errorType).toBe('server_error');
			}
		});

		it('should throw TogglApiError for client error (400)', async () => {
			mockRequestUrl.mockResolvedValueOnce({ status: 400, json: {} });

			try {
				await api.getMe();
				expect.fail('Should have thrown');
			} catch (error) {
				expect(error).toBeInstanceOf(TogglApiError);
				expect((error as TogglApiError).statusCode).toBe(400);
				expect((error as TogglApiError).errorType).toBe('unknown');
			}
		});
	});
});
