import { describe, expect, it } from 'vitest';
import { readPreferences, resolveTheme } from './reading.svelte';
import { parseBookmarks, bookmarkKey } from './bookmarks';

describe('reading preferences', () => {
	it('starts on Auto and validates each stored value independently', () => {
		const values: Record<string, string> = {
			'scrutabor-theme': 'church',
			'scrutabor-reading': '__proto__',
			'scrutabor-spacing': 'relaxed',
			'scrutabor-numbers': 'off'
		};
		expect(readPreferences(() => null)).toEqual({
			appearance: 'auto',
			size: 'normal',
			spacing: 'standard',
			numbers: true
		});
		expect(readPreferences((k) => values[k])).toEqual({
			appearance: 'dark',
			size: 'normal',
			spacing: 'relaxed',
			numbers: false
		});
	});
	it('only follows changes to the system appearance on Auto', () => {
		for (const dark of [true, false]) {
			expect(resolveTheme('auto', dark)).toBe(dark ? 'dark' : 'light');
			expect(resolveTheme('dark', dark)).toBe('dark');
			expect(resolveTheme('light', dark)).toBe('light');
		}
	});
	it('keeps only reading links inside the book', () => {
		const item = { path: bookmarkKey('pl', '/orationes/ave-maria'), title: 'Ave María' };
		expect(parseBookmarks('{')).toEqual([]);
		expect(
			parseBookmarks(
				JSON.stringify([
					null,
					[],
					item,
					{ ...item, path: '//other.example' },
					{ ...item, path: '/pl/ordo/../../outside' },
					{ ...item, path: '/en/search' }
				])
			)
		).toEqual([item]);
	});
});
