import { vi, Mock } from 'vitest';

export interface MockApp {
	vault: {
		getAbstractFileByPath: Mock;
	};
	fileManager: {
		processFrontMatter: Mock;
	};
	metadataCache: {
		getFileCache: Mock;
	};
}

export interface MockTFile {
	path: string;
	basename: string;
	extension: string;
}

export const createMockApp = (): MockApp => ({
	vault: {
		getAbstractFileByPath: vi.fn(),
	},
	fileManager: {
		processFrontMatter: vi.fn(),
	},
	metadataCache: {
		getFileCache: vi.fn(),
	},
});

export const createMockTFile = (overrides: Partial<MockTFile> = {}): MockTFile => ({
	path: 'test/note.md',
	basename: 'note',
	extension: 'md',
	...overrides,
});

export interface FrontmatterLinkCache {
	key: string;
	link: string;
	original: string;
	displayText?: string;
}

export interface MockFileCacheOptions {
	frontmatter?: Record<string, unknown> | null;
	frontmatterLinks?: FrontmatterLinkCache[];
}

export const createMockFileCache = (
	options: Record<string, unknown> | null | MockFileCacheOptions = null
) => {
	// Legacy support: if passed a simple object or null, treat as frontmatter only
	if (options === null) {
		return null;
	}

	// Check if it's the new options format (has frontmatter or frontmatterLinks keys)
	if ('frontmatter' in options || 'frontmatterLinks' in options) {
		const opts = options as MockFileCacheOptions;
		if (!opts.frontmatter && !opts.frontmatterLinks) {
			return null;
		}
		return {
			frontmatter: opts.frontmatter || undefined,
			frontmatterLinks: opts.frontmatterLinks || undefined,
		};
	}

	// Legacy format: treat the entire object as frontmatter
	return {
		frontmatter: options as Record<string, unknown>,
	};
};

// Helper to setup processFrontMatter mock for getParentProject tests
export const setupProcessFrontMatterMock = (
	mockApp: MockApp,
	frontmatter: Record<string, unknown>
) => {
	mockApp.fileManager.processFrontMatter.mockImplementationOnce(
		async (_file: unknown, callback: (fm: Record<string, unknown>) => void) => {
			callback(frontmatter);
		}
	);
};
