import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EntryTitleGenerator } from '../../src/entry-title';
import { FrontmatterManager } from '../../src/frontmatter';
import { createMockApp, createMockTFile } from '../mocks/obsidian';
import { createDefaultSettings } from '../mocks/fixtures';
import type { App, TFile } from 'obsidian';

describe('EntryTitleGenerator', () => {
	let generator: EntryTitleGenerator;
	let frontmatterManager: FrontmatterManager;
	let mockApp: ReturnType<typeof createMockApp>;

	beforeEach(() => {
		mockApp = createMockApp();
		const settings = createDefaultSettings();
		frontmatterManager = new FrontmatterManager(mockApp as unknown as App, settings);
		generator = new EntryTitleGenerator(settings, frontmatterManager);
	});

	describe('getSeparator', () => {
		it('should return empty string for none', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				separatorType: 'none',
			});
			frontmatterManager.updateSettings(settings);
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: 'TaskNote' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce({
				frontmatter: { project: 'Project' },
			});

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('ProjectTaskNote');
		});

		it('should return space for space type', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				separatorType: 'space',
			});
			frontmatterManager.updateSettings(settings);
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: 'TaskNote' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce({
				frontmatter: { project: 'Project' },
			});

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('Project TaskNote');
		});

		it('should return slash for slash type', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				separatorType: 'slash',
			});
			frontmatterManager.updateSettings(settings);
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: 'TaskNote' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce({
				frontmatter: { project: 'Project' },
			});

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('Project/TaskNote');
		});

		it('should return custom separator for custom type', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				separatorType: 'custom',
				customSeparator: ' - ',
			});
			frontmatterManager.updateSettings(settings);
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: 'TaskNote' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce({
				frontmatter: { project: 'Project' },
			});

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('Project - TaskNote');
		});

		it('should default to slash for unknown separator type', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				separatorType: 'unknown' as 'slash', // Force invalid type
			});
			frontmatterManager.updateSettings(settings);
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: 'TaskNote' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce({
				frontmatter: { project: 'Project' },
			});

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('Project/TaskNote');
		});
	});

	describe('generateTitle', () => {
		it('should return only filename when parentProjectEnabled is false', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: false,
			});
			frontmatterManager.updateSettings(settings);
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: 'MyTask' });

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('MyTask');
		});

		it('should return only filename when no parent project exists', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
			});
			frontmatterManager.updateSettings(settings);
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: 'MyTask' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce(null);

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('MyTask');
		});

		it('should combine parent project and filename', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				separatorType: 'slash',
			});
			frontmatterManager.updateSettings(settings);
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: 'SubTask' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce({
				frontmatter: { project: 'MainProject' },
			});

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('MainProject/SubTask');
		});

		it('should handle wiki link in parent project', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				separatorType: 'slash',
			});
			frontmatterManager.updateSettings(settings);
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: 'SubTask' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce({
				frontmatter: { project: '[[ParentProject]]' },
			});

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('ParentProject/SubTask');
		});

		it('should use custom project key', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				parentProjectKey: 'parent',
				separatorType: 'slash',
			});
			frontmatterManager.updateSettings(settings);
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: 'Task' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce({
				frontmatter: { parent: 'CustomParent' },
			});

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('CustomParent/Task');
		});
	});

	describe('updateSettings', () => {
		it('should update generator settings', async () => {
			// Initially with default settings
			let mockFile = createMockTFile({ basename: 'Task' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce({
				frontmatter: { project: 'Project' },
			});

			let result = await generator.generateTitle(mockFile as unknown as TFile);
			expect(result).toBe('Task'); // parentProjectEnabled is false by default

			// Update settings to enable parent project
			const newSettings = createDefaultSettings({
				parentProjectEnabled: true,
				separatorType: 'space',
			});
			frontmatterManager.updateSettings(newSettings);
			generator.updateSettings(newSettings);

			mockFile = createMockTFile({ basename: 'Task' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce({
				frontmatter: { project: 'Project' },
			});

			result = await generator.generateTitle(mockFile as unknown as TFile);
			expect(result).toBe('Project Task');
		});
	});

	describe('edge cases', () => {
		it('should handle empty basename', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				separatorType: 'slash',
			});
			frontmatterManager.updateSettings(settings);
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: '' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce({
				frontmatter: { project: 'Project' },
			});

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('Project/');
		});

		it('should handle special characters in filename', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: false,
			});
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: 'Task (Draft) #1' });

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('Task (Draft) #1');
		});

		it('should handle unicode characters in filename', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				separatorType: 'slash',
			});
			frontmatterManager.updateSettings(settings);
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: 'タスク' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce({
				frontmatter: { project: 'プロジェクト' },
			});

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('プロジェクト/タスク');
		});

		it('should handle empty custom separator', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				separatorType: 'custom',
				customSeparator: '',
			});
			frontmatterManager.updateSettings(settings);
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: 'Task' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce({
				frontmatter: { project: 'Project' },
			});

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('ProjectTask');
		});

		it('should handle long custom separator', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				separatorType: 'custom',
				customSeparator: ' :: ',
			});
			frontmatterManager.updateSettings(settings);
			generator.updateSettings(settings);

			const mockFile = createMockTFile({ basename: 'Task' });
			mockApp.metadataCache.getFileCache.mockReturnValueOnce({
				frontmatter: { project: 'Project' },
			});

			const result = await generator.generateTitle(mockFile as unknown as TFile);

			expect(result).toBe('Project :: Task');
		});
	});
});
