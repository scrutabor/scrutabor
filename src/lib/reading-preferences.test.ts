import { describe, expect, it } from 'vitest';
import { readPreferences, resolveTheme } from './reading.svelte';
import { parseBookmarks } from './bookmarks';
import { bookmarkEntries } from './bookmark-entries';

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
	it('keeps only language-neutral reading paths', () => {
		expect(parseBookmarks('{')).toEqual([]);
		expect(
			parseBookmarks(
				JSON.stringify([
					null,
					[],
					'/orationes/ave-maria',
					'/orationes/ave-maria?w=1',
					'/ordo/canon?dies=2026-12-20',
					'/en/orationes/ave-maria',
					'//other.example',
					'/ordo/../../outside',
					'/search'
				])
			)
		).toEqual(['/orationes/ave-maria']);
	});
	it('looks up titles in the active language without changing the saved order', () => {
		const paths = ['/orationes/ave-maria', '/ordo/canon', '/orationes/pater-noster'];
		expect(bookmarkEntries(paths, 'pl').map((b) => b.subtitle)).toEqual([
			'Zdrowaś Maryjo',
			'Kanon',
			'Ojcze nasz'
		]);
		expect(bookmarkEntries(paths, 'en')[0]).toMatchObject({
			title: 'Ave María',
			subtitle: 'Hail Mary',
			href: '/app/en/orationes/ave-maria'
		});
	});
	it('uses the active language for Mass formularies and commemorations', () => {
		const paths = ['/formularium/nativitas-domini-in-nocte', '/commemoratio/sancta-angela-mericia'];
		for (const lang of ['pl', 'en'] as const) {
			const entries = bookmarkEntries(
				[...paths, '/commemoratio/missing', '/orationes/missing'],
				lang
			);
			expect(entries.map((b) => b.href)).toEqual(paths.map((path) => '/app/' + lang + path));
			expect(entries.every((b) => b.title && b.subtitle)).toBe(true);
		}
	});
});
