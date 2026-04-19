import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
	test: {
		globals: true,
		environment: 'node',
		setupFiles: ['./tests/setup.ts'],
		include: ['tests/**/*.test.ts'],
		coverage: {
			provider: 'v8',
			include: ['src/**/*.ts'],
			exclude: ['src/view.ts', 'src/settings.ts'],
		},
	},
	resolve: {
		alias: {
			obsidian: path.resolve(__dirname, 'tests/mocks/obsidian-mock.ts'),
		},
	},
});
