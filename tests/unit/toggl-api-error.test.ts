import { describe, it, expect } from 'vitest';
import { TogglApiError } from '../../src/toggl-api';

describe('TogglApiError', () => {
	describe('determineErrorType', () => {
		it('should return rate_limited for status code 429', () => {
			const error = new TogglApiError('Rate limited', 429, true);
			expect(error.errorType).toBe('rate_limited');
		});

		it('should return rate_limited for status code 402', () => {
			const error = new TogglApiError('Payment required', 402);
			expect(error.errorType).toBe('rate_limited');
		});

		it('should return unauthorized for status code 401', () => {
			const error = new TogglApiError('Unauthorized', 401);
			expect(error.errorType).toBe('unauthorized');
		});

		it('should return unauthorized for status code 403', () => {
			const error = new TogglApiError('Forbidden', 403);
			expect(error.errorType).toBe('unauthorized');
		});

		it('should return not_found for status code 404', () => {
			const error = new TogglApiError('Not found', 404);
			expect(error.errorType).toBe('not_found');
		});

		it('should return server_error for status code 500', () => {
			const error = new TogglApiError('Server error', 500);
			expect(error.errorType).toBe('server_error');
		});

		it('should return server_error for status code 502', () => {
			const error = new TogglApiError('Bad gateway', 502);
			expect(error.errorType).toBe('server_error');
		});

		it('should return server_error for status code 503', () => {
			const error = new TogglApiError('Service unavailable', 503);
			expect(error.errorType).toBe('server_error');
		});

		it('should return network_error for status code 0', () => {
			const error = new TogglApiError('Network error', 0);
			expect(error.errorType).toBe('network_error');
		});

		it('should return unknown for unrecognized status code', () => {
			const error = new TogglApiError('Bad request', 400);
			expect(error.errorType).toBe('unknown');
		});
	});

	describe('getUserFriendlyMessage', () => {
		it('should return appropriate message for rate_limited', () => {
			const error = new TogglApiError('Rate limited', 429, true);
			expect(error.getUserFriendlyMessage()).toBe(
				'API rate limit exceeded. Please wait a few minutes before trying again.'
			);
		});

		it('should return appropriate message for unauthorized', () => {
			const error = new TogglApiError('Unauthorized', 401);
			expect(error.getUserFriendlyMessage()).toBe(
				'Invalid API token. Please check your Toggl API token in settings.'
			);
		});

		it('should return appropriate message for not_found', () => {
			const error = new TogglApiError('Not found', 404);
			expect(error.getUserFriendlyMessage()).toBe(
				'Resource not found. The entry may have been deleted.'
			);
		});

		it('should return appropriate message for server_error', () => {
			const error = new TogglApiError('Server error', 500);
			expect(error.getUserFriendlyMessage()).toBe(
				'Toggl server error. Please try again later.'
			);
		});

		it('should return appropriate message for network_error', () => {
			const error = new TogglApiError('Network error', 0);
			expect(error.getUserFriendlyMessage()).toBe(
				'Network error. Please check your internet connection.'
			);
		});

		it('should return generic message for unknown error type', () => {
			const error = new TogglApiError('Bad request', 400);
			expect(error.getUserFriendlyMessage()).toBe(
				'An error occurred: Bad request'
			);
		});
	});

	describe('constructor', () => {
		it('should set message correctly', () => {
			const error = new TogglApiError('Test message', 500);
			expect(error.message).toBe('Test message');
		});

		it('should set statusCode correctly', () => {
			const error = new TogglApiError('Test', 404);
			expect(error.statusCode).toBe(404);
		});

		it('should set isRateLimited correctly', () => {
			const error = new TogglApiError('Rate limited', 429, true);
			expect(error.isRateLimited).toBe(true);
		});

		it('should default isRateLimited to false', () => {
			const error = new TogglApiError('Test', 500);
			expect(error.isRateLimited).toBe(false);
		});

		it('should set name to TogglApiError', () => {
			const error = new TogglApiError('Test', 500);
			expect(error.name).toBe('TogglApiError');
		});
	});
});
