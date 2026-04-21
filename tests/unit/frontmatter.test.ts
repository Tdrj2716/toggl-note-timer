import { describe, it, expect, vi, beforeEach } from 'vitest';
import { FrontmatterManager } from '../../src/frontmatter';
import { createMockApp, createMockTFile, createMockFileCache, setupProcessFrontMatterMock } from '../mocks/obsidian';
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

	describe('extractProjectName (tested via getParentProject)', () => {
		// Note: The frontmatterLinks tests are no longer applicable since
		// getParentProject now uses processFrontMatter directly which returns
		// the raw YAML values, not parsed frontmatterLinks.
		// These tests now verify the extractProjectName logic with raw values.

		it('should extract project name from wikilink string', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: '[[ProjectNote]]' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should extract filename from path in wikilink', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: '[[folder/subfolder/ProjectNote]]' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should ignore header reference in wikilink', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: '[[ProjectNote#Section]]' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should return plain string value', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: 'PlainProject' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('PlainProject');
		});

		it('should extract first element from array', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: ['[[FirstProject]]', '[[SecondProject]]'] });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('FirstProject');
		});
	});

	describe('parseProjectValue', () => {
		// Note: parseProjectValue is private, so we test it through getParentProject

		it('should return plain string as-is', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: 'Plain Project Name' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('Plain Project Name');
		});

		it('should extract filename from [[link]]', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: '[[ProjectNote]]' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should extract filename from [[path/link]]', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: '[[folder/subfolder/ProjectNote]]' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should ignore alias in [[link|alias]]', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: '[[ProjectNote|Display Name]]' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should ignore header in [[link#header]]', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: '[[ProjectNote#Section]]' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should return null for multiple links', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: '[[Project1]], [[Project2]]' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});

		it('should handle link with both path, alias and header', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: '[[folder/ProjectNote#Section|Alias]]' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('ProjectNote');
		});

		it('should return null for invalid wiki link format', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: '[[]]' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});

		it('should trim plain string values', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: '  Project Name  ' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('Project Name');
		});
	});

	describe('getParentProject', () => {
		it('should return null when parentProjectEnabled is false', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: false });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			// No need to setup mock since it returns early

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});

		it('should return null when no frontmatter exists', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, {});

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});

		it('should return null when project key is missing', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { other_key: 'value' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});

		it('should return first element for array values', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: ['Project1', 'Project2'] });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			// extractProjectName now returns the first element of arrays
			expect(result).toBe('Project1');
		});

		it('should use custom parentProjectKey', async () => {
			const settings = createDefaultSettings({
				parentProjectEnabled: true,
				parentProjectKey: 'custom_project',
			});
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { custom_project: 'Custom Project' });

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

		it('should replace existing non-negative duration value', async () => {
			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = { duration: 100 };

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			const result = await manager.onEnd(mockFile as unknown as TFile, 50);

			expect(capturedFrontmatter['duration']).toBe(50);
			expect(result.warning).toBeUndefined();
		});

		it('should replace zero duration without warning', async () => {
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
			expect(result.warning).toContain('not a valid number');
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

			expect(capturedFrontmatter['time_spent']).toBe(100);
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

		it('should replace with correct unit conversion', async () => {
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

			expect(capturedFrontmatter['duration']).toBe(3); // replacement
			expect(result.warning).toBeUndefined();
		});

		it('should replace duration from Toggl cumulative total (fix double-counting)', async () => {
			const mockFile = createMockTFile();
			let capturedFrontmatter: Record<string, unknown> = { duration: 3600 }; // 1 hour from session 1

			mockApp.fileManager.processFrontMatter.mockImplementationOnce(
				async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
					callback(capturedFrontmatter);
				}
			);

			// Simulate session 2: calculateDuration returns cumulative 5400 (1h + 30min)
			const result = await manager.onEnd(mockFile as unknown as TFile, 5400);

			// Should be 5400 (replacement), not 9000 (3600 + 5400)
			expect(capturedFrontmatter['duration']).toBe(5400);
			expect(result.warning).toBeUndefined();
		});
	});

	describe('convertDuration rounding', () => {
		describe('when durationUnit is second', () => {
			it('should return integer seconds without rounding', async () => {
				const settings = createDefaultSettings({ durationUnit: 'second' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				await manager.onEnd(mockFile as unknown as TFile, 123);

				expect(capturedFrontmatter['duration']).toBe(123);
			});

			it('should handle zero seconds', async () => {
				const settings = createDefaultSettings({ durationUnit: 'second' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				await manager.onEnd(mockFile as unknown as TFile, 0);

				expect(capturedFrontmatter['duration']).toBe(0);
			});

			it('should handle large values', async () => {
				const settings = createDefaultSettings({ durationUnit: 'second' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				await manager.onEnd(mockFile as unknown as TFile, 3600);

				expect(capturedFrontmatter['duration']).toBe(3600);
			});
		});

		describe('when durationUnit is minute', () => {
			it('should handle zero seconds', async () => {
				const settings = createDefaultSettings({ durationUnit: 'minute' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				await manager.onEnd(mockFile as unknown as TFile, 0);

				expect(capturedFrontmatter['duration']).toBe(0);
			});

			it('should handle exact divisions without rounding', async () => {
				const settings = createDefaultSettings({ durationUnit: 'minute' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				// 60 seconds → 1.0 minute
				await manager.onEnd(mockFile as unknown as TFile, 60);
				expect(capturedFrontmatter['duration']).toBe(1);

				// 120 seconds → 2.0 minutes
				capturedFrontmatter = {};
				await manager.onEnd(mockFile as unknown as TFile, 120);
				expect(capturedFrontmatter['duration']).toBe(2);
			});

			it('should round down when 2nd decimal < 5', async () => {
				const settings = createDefaultSettings({ durationUnit: 'minute' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				// 91 seconds → 1.516... → 1.5 minutes
				await manager.onEnd(mockFile as unknown as TFile, 91);
				expect(capturedFrontmatter['duration']).toBe(1.5);

				// 62 seconds → 1.033... → 1.0 minutes
				capturedFrontmatter = {};
				await manager.onEnd(mockFile as unknown as TFile, 62);
				expect(capturedFrontmatter['duration']).toBe(1);
			});

			it('should round up when 2nd decimal >= 5', async () => {
				const settings = createDefaultSettings({ durationUnit: 'minute' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				// 95 seconds → 1.583... → 1.6 minutes
				await manager.onEnd(mockFile as unknown as TFile, 95);
				expect(capturedFrontmatter['duration']).toBe(1.6);

				// 65 seconds → 1.083... → 1.1 minutes
				capturedFrontmatter = {};
				await manager.onEnd(mockFile as unknown as TFile, 65);
				expect(capturedFrontmatter['duration']).toBe(1.1);

				// 64 seconds → 1.066... → 1.1 minutes
				capturedFrontmatter = {};
				await manager.onEnd(mockFile as unknown as TFile, 64);
				expect(capturedFrontmatter['duration']).toBe(1.1);

				// 63 seconds → 1.05 → 1.1 minutes (midpoint)
				capturedFrontmatter = {};
				await manager.onEnd(mockFile as unknown as TFile, 63);
				expect(capturedFrontmatter['duration']).toBe(1.1);
			});

			it('should handle very small values', async () => {
				const settings = createDefaultSettings({ durationUnit: 'minute' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				// 1 second → 0.016... → 0.0 minutes
				await manager.onEnd(mockFile as unknown as TFile, 1);
				expect(capturedFrontmatter['duration']).toBe(0);
			});

			it('should handle large values', async () => {
				const settings = createDefaultSettings({ durationUnit: 'minute' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				// 3599 seconds → 59.983... → 60.0 minutes
				await manager.onEnd(mockFile as unknown as TFile, 3599);
				expect(capturedFrontmatter['duration']).toBe(60);
			});
		});

		describe('when durationUnit is hour', () => {
			it('should handle zero seconds', async () => {
				const settings = createDefaultSettings({ durationUnit: 'hour' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				await manager.onEnd(mockFile as unknown as TFile, 0);

				expect(capturedFrontmatter['duration']).toBe(0);
			});

			it('should handle exact divisions without rounding', async () => {
				const settings = createDefaultSettings({ durationUnit: 'hour' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				// 3600 seconds → 1.0 hour
				await manager.onEnd(mockFile as unknown as TFile, 3600);
				expect(capturedFrontmatter['duration']).toBe(1);

				// 7200 seconds → 2.0 hours
				capturedFrontmatter = {};
				await manager.onEnd(mockFile as unknown as TFile, 7200);
				expect(capturedFrontmatter['duration']).toBe(2);
			});

			it('should round down when 2nd decimal < 5', async () => {
				const settings = createDefaultSettings({ durationUnit: 'hour' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				// 5460 seconds → 1.516... → 1.5 hours
				await manager.onEnd(mockFile as unknown as TFile, 5460);
				expect(capturedFrontmatter['duration']).toBe(1.5);

				// 3720 seconds → 1.033... → 1.0 hours
				capturedFrontmatter = {};
				await manager.onEnd(mockFile as unknown as TFile, 3720);
				expect(capturedFrontmatter['duration']).toBe(1);
			});

			it('should round up when 2nd decimal >= 5', async () => {
				const settings = createDefaultSettings({ durationUnit: 'hour' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				// 5700 seconds → 1.583... → 1.6 hours
				await manager.onEnd(mockFile as unknown as TFile, 5700);
				expect(capturedFrontmatter['duration']).toBe(1.6);

				// 3900 seconds → 1.083... → 1.1 hours
				capturedFrontmatter = {};
				await manager.onEnd(mockFile as unknown as TFile, 3900);
				expect(capturedFrontmatter['duration']).toBe(1.1);

				// 3840 seconds → 1.066... → 1.1 hours
				capturedFrontmatter = {};
				await manager.onEnd(mockFile as unknown as TFile, 3840);
				expect(capturedFrontmatter['duration']).toBe(1.1);

				// 3780 seconds → 1.05 → 1.1 hours (midpoint)
				capturedFrontmatter = {};
				await manager.onEnd(mockFile as unknown as TFile, 3780);
				expect(capturedFrontmatter['duration']).toBe(1.1);
			});

			it('should handle very small values', async () => {
				const settings = createDefaultSettings({ durationUnit: 'hour' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				// 60 seconds → 0.016... → 0.0 hours
				await manager.onEnd(mockFile as unknown as TFile, 60);
				expect(capturedFrontmatter['duration']).toBe(0);
			});

			it('should handle large values', async () => {
				const settings = createDefaultSettings({ durationUnit: 'hour' });
				manager.updateSettings(settings);

				const mockFile = createMockTFile();
				let capturedFrontmatter: Record<string, unknown> = {};

				mockApp.fileManager.processFrontMatter.mockImplementation(
					async (_file: TFile, callback: (fm: Record<string, unknown>) => void) => {
						callback(capturedFrontmatter);
					}
				);

				// 359940 seconds → 99.983... → 100.0 hours
				await manager.onEnd(mockFile as unknown as TFile, 359940);
				expect(capturedFrontmatter['duration']).toBe(100);
			});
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
			setupProcessFrontMatterMock(mockApp, { new_key: 'New Project' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('New Project');
		});
	});

	describe('edge cases', () => {
		it('should handle empty frontmatter object', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, {});

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBeNull();
		});

		it('should handle special characters in project name', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: 'Project & Co. (2024)' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('Project & Co. (2024)');
		});

		it('should handle unicode characters in project name', async () => {
			const settings = createDefaultSettings({ parentProjectEnabled: true });
			manager.updateSettings(settings);

			const mockFile = createMockTFile();
			setupProcessFrontMatterMock(mockApp, { project: 'プロジェクト名' });

			const result = await manager.getParentProject(mockFile as unknown as TFile);

			expect(result).toBe('プロジェクト名');
		});
	});
});
