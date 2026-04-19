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

export const createMockFileCache = (frontmatter: Record<string, unknown> | null = null) => {
	if (!frontmatter) {
		return null;
	}
	return {
		frontmatter,
	};
};
