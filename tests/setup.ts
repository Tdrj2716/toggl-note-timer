import { vi } from 'vitest';
import { requestUrl, Notice } from 'obsidian';

// Reset all mocks before each test
beforeEach(() => {
	vi.clearAllMocks();
	// Reset mocked functions
	(requestUrl as ReturnType<typeof vi.fn>).mockReset();
	(Notice as ReturnType<typeof vi.fn>).mockReset();
});
