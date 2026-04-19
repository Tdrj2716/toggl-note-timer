import { describe, it, expect, vi, beforeEach } from 'vitest';
import { FrontmatterManager } from '../../src/frontmatter';
import { createMockApp, createMockTFile, createMockFileCache } from '../mocks/obsidian';
import { createDefaultSettings } from '../mocks/fixtures';
import type { App, TFile } from 'obsidian';

describe('FrontmatterManager', () => {
	let manager: FrontmatterManager;
	let mockApp: ReturnType<typeof createMockApp>;

	beforeEach(() => {
		mockApp = createMockApp();
		const settings = createDefaultSettings();
		manager = new FrontmatterManager(mockApp as unknown as App, settings);
	});

	describe('frontmatterLinks support (v1.4.0+)', () => {
		it('should extract project name from frontmatterLinks', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({
					frontmatter: { project: '[[ProjectNote]]' },
					frontmatterLinks: [
						{
							key: 'project',
							link: 'ProjectNote',
							original: '[[ProjectNote]]',
						},
					],
				})
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should extract filename from path in frontmatterLinks', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({
					frontmatter: { project: '[[folder/subfolder/ProjectNote]]' },
					frontmatterLinks: [
						{
							key: 'project',
							link: 'folder/subfolder/ProjectNote',
							original: '[[folder/subfolder/ProjectNote]]',
						},
					],
				})
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should ignore header reference in frontmatterLinks', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({
					frontmatter: { project: '[[ProjectNote#Section]]' },
					frontmatterLinks: [
						{
							key: 'project',
							link: 'ProjectNote#Section',
							original: '[[ProjectNote#Section]]',
						},
					],
				})
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should use frontmatterLinks over frontmatter value', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({
					frontmatter: { project: '[[ProjectNote]]' },
					frontmatterLinks: [
						{
							key: 'project',
							link: 'RealProject',
							original: '[[RealProject]]',
						},
					],
				})
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			// Should use frontmatterLinks data
			expect(result).toBe('RealProject');
		});

		it('should ignore frontmatterLinks with different key', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({
					frontmatter: { project: 'PlainProject' },
					frontmatterLinks: [
						{
							key: 'other_field',
							link: 'OtherNote',
							original: '[[OtherNote]]',
						},
					],
				})
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			// Should fall back to plain frontmatter value
			expect(result).toBe('PlainProject');
		});
	});

	describe('parseProjectValue', () => {
		// Note: parseProjectValue is private, so we test it through getParentProject
		// We need to enable parentProjectEnabled and set up the mock cache

		it('should return plain string as-is', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ project: 'Plain Project Name' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('Plain Project Name');
		});

		it('should extract filename from [[link]]', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ project: '[[ProjectNote]]' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should extract filename from [[path/link]]', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ project: '[[folder/subfolder/ProjectNote]]' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should ignore alias in [[link|alias]]', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ project: '[[ProjectNote|Display Name]]' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should ignore header in [[link#header]]', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ project: '[[ProjectNote#Section]]' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should return null for multiple links', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ project: '[[Project1]], [[Project2]]' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});

		it('should handle link with both path, alias and header', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ project: '[[folder/ProjectNote#Section|Alias]]' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should return null for invalid wiki link format', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ project: '[[]]' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});

		it('should trim plain string values', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ project: '  Project Name  ' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('Project Name');
		});
	});

	describe('getParentProject', () => {
		it('should return null when parentProjectEnabled is false', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: false });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ project: 'Test Project' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});

		it('should return null when no frontmatter exists', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(null);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});

		it('should return null when project key is missing', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ other_key: 'value' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});

		it('should return null for array values', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ project: ['Project1', 'Project2'] })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});

		it('should use custom parentProjectKey', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				parentProjectKey: 'custom_project',
			});
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ custom_project: 'Custom Project' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('Custom Project');
		});
	});

	describe('getTogglProjectId', () => {
		it('should return toggl_project_id as string', async () => {
			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ toggl_project_id: '12345' })
			);

			const result = await manager.getTogglProjectId(mockFile as unknown as TFile);

			expect(result).toBe('12345');
		});

		it('should convert number to string', async () => {
			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ toggl_project_id: 12345 })
			);

			const result = await manager.getTogglProjectId(mockFile as unknown as TFile);

			expect(result).toBe('12345');
		});

		it('should return null when toggl_project_id is missing', async () => {
			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ other_key: 'value' })
			);

			const result = await manager.getTogglProjectId(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});

		it('should return null when no frontmatter exists', async () => {
			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(null);

			const result = await manager.getTogglProjectId(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});
	});

	describe('onStart', () => {
		it('should set status', async () => {
			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = {};

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			await manager.onStart(mockFile as unknown as TFile);

			expect(capturedFrontmatter['status']).toBe('in progress');
		});

		it('should not set status when statusEnabled is false', async () => {
			const settings = createDefaultSettings({ statusEnabled: false });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = {};

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			await manager.onStart(mockFile as unknown as TFile);

			expect(capturedFrontmatter['status']).toBeUndefined();
		});

		it('should use custom statusKey and statusValueStart', async () => {
			const settings = createDefaultSettings({
				statusKey: 'task_status',
				statusValueStart: 'working',
			});
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = {};

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			await manager.onStart(mockFile as unknown as TFile);

			expect(capturedFrontmatter['task_status']).toBe('working');
		});
	});

	describe('onStop', () => {
		it('should update status to stop value', async () => {
			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = {};

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			await manager.onStop(mockFile as unknown as TFile);

			expect(capturedFrontmatter['status']).toBe('pending');
		});

		it('should not update status when statusEnabled is false', async () => {
			const settings = createDefaultSettings({ statusEnabled: false });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = {};

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			await manager.onStop(mockFile as unknown as TFile);

			expect(capturedFrontmatter['status']).toBeUndefined();
		});
	});

	describe('onEnd', () => {
		it('should set duration and status', async () => {
			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = {};

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			const result = await manager.onEnd(mockFile as unknown as TFile, 3600);

			expect(capturedFrontmatter['duration']).toBe(3600);
			expect(capturedFrontmatter['status']).toBe('done');
			expect(result.warning).toBeUndefined();
		});

		it('should not set status when statusEnabled is false', async () => {
			const settings = createDefaultSettings({ statusEnabled: false });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = {};

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			const result = await manager.onEnd(mockFile as unknown as TFile, 3600);

			expect(capturedFrontmatter['duration']).toBe(3600);
			expect(capturedFrontmatter['status']).toBeUndefined();
			expect(result.warning).toBeUndefined();
		});

		it('should add to existing non-negative duration value', async () => {
			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = { duration: 100 };

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			const result = await manager.onEnd(mockFile as unknown as TFile, 50);

			expect(capturedFrontmatter['duration']).toBe(150);
			expect(result.warning).toBeUndefined();
		});

		it('should add to zero duration without warning', async () => {
			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = { duration: 0 };

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			const result = await manager.onEnd(mockFile as unknown as TFile, 100);

			expect(capturedFrontmatter['duration']).toBe(100);
			expect(result.warning).toBeUndefined();
		});

		it('should replace negative duration value and return warning', async () => {
			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = { duration: -50 };

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			const result = await manager.onEnd(mockFile as unknown as TFile, 100);

			expect(capturedFrontmatter['duration']).toBe(100);
			expect(result.warning).toContain('negative');
		});

		it('should replace non-numeric duration value and return warning', async () => {
			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = { duration: 'invalid' };

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			const result = await manager.onEnd(mockFile as unknown as TFile, 100);

			expect(capturedFrontmatter['duration']).toBe(100);
			expect(result.warning).toContain('not a number');
		});

		it('should use custom duration key', async () => {
			const settings = createDefaultSettings({ durationKey: 'time_spent' });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = { time_spent: 200 };

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			const result = await manager.onEnd(mockFile as unknown as TFile, 100);

			expect(capturedFrontmatter['time_spent']).toBe(300);
			expect(result.warning).toBeUndefined();
		});

		it('should convert duration to minutes when unit is minute', async () => {
			const settings = createDefaultSettings({ durationUnit: 'minute' });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = {};

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			const result = await manager.onEnd(mockFile as unknown as TFile, 120); // 120 seconds

			expect(capturedFrontmatter['duration']).toBe(2); // 2 minutes
			expect(result.warning).toBeUndefined();
		});

		it('should convert duration to hours when unit is hour', async () => {
			const settings = createDefaultSettings({ durationUnit: 'hour' });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = {};

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			const result = await manager.onEnd(mockFile as unknown as TFile, 3600); // 3600 seconds

			expect(capturedFrontmatter['duration']).toBe(1); // 1 hour
			expect(result.warning).toBeUndefined();
		});

		it('should accumulate with correct unit conversion', async () => {
			const settings = createDefaultSettings({ durationUnit: 'minute' });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = { duration: 5 }; // 5 minutes existing

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			const result = await manager.onEnd(mockFile as unknown as TFile, 180); // 180 seconds = 3 minutes

			expect(capturedFrontmatter['duration']).toBe(8); // 5 + 3 = 8 minutes
			expect(result.warning).toBeUndefined();
		});
	});

	describe('updateSettings', () => {
		it('should update internal settings', async () => {
			const newSettings = createDefaultSettings({
				parentProjectEnabled: true,
				parentProjectKey: 'new_key',
			});

			manager.updateSettings(newSettings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ new_key: 'New Project' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('New Project');
		});
	});

	describe('edge cases', () => {
		it('should handle empty frontmatter object', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({})
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});

		it('should handle special characters in project name', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ project: 'Project & Co. (2024)' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('Project & Co. (2024)');
		});

		it('should handle unicode characters in project name', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(
				createMockFileCache({ project: 'プロジェクト名' })
			);

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('プロジェクト名');
		});
	});
});
