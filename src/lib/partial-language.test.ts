// The contract for a PARTIAL language package, proven against a simulated
// one (no untranslated production content is added for this): the landing
// falls back to a covered specimen or none, and search offers only pages
// the package can open. Both packages ship complete today; these tests are
// what keeps the next language from being blocked by a specific verse or served
// dead-end results.
import { describe, expect, it, vi } from 'vitest';

const COVERED = ['orationes/gloria-patri', 'orationes/ave-maria'];

vi.mock('./corpus-metadata', async (importOriginal) => {
	const actual = await importOriginal<typeof import('./corpus-metadata')>();
	return {
		...actual,
		textKeysFor: (lang: string) => (lang === 'en' ? COVERED : actual.textKeysFor(lang as never))
	};
});

import { loadText } from './corpus';
import { pickSpecimen } from './specimen';
import { searchBook } from './search';

describe('a partial language package', () => {
	it('lands on a covered specimen instead of requiring the motto', async () => {
		const load = (key: string, lang: 'pl' | 'en') =>
			COVERED.includes(key) ? loadText(key, lang) : Promise.resolve(undefined);
		const specimen = await pickSpecimen('en', load);
		expect(specimen).not.toBeNull();
		expect(COVERED).toContain(specimen!.doc.id.replace('.', '/'));
		expect(specimen!.doc.segments).toHaveLength(1);
		expect(Object.keys(specimen!.gloss.segments)).toHaveLength(1);
	});

	it('yields null rather than an error when nothing is covered', async () => {
		const specimen = await pickSpecimen('en', () => Promise.resolve(undefined));
		expect(specimen).toBeNull();
	});

	it.each(['pl', 'en'] as const)('builds a complete localized quotation for %s', async (lang) => {
		const specimen = await pickSpecimen(lang, loadText);
		expect(specimen?.motto).toBe(true);
		const words = specimen?.doc.segments[0].words ?? [];
		expect(words.map((w) => w.form + (w.post ?? '')).join(' ')).toBe('Dómine, doce nos oráre.');
		expect(words.map((w) => w.lemma)).toEqual(['dominus', 'doceo', 'nos', 'oro']);
		expect(words[0].morph.case).toBe('voc');
		expect(words[1].morph.mood).toBe('imp');
		expect(words[2].morph.case).toBe('acc');
		expect(words[3].morph.mood).toBe('inf');
		expect(specimen?.gloss.segments.s01.translation).toBe(
			lang === 'pl' ? 'Panie, naucz nas modlić się.' : 'Lord, teach us to pray.'
		);
		expect(specimen?.doc.analysis_defaults.review).toBe('pending');
	});

	it('offers only titles the package can open', async () => {
		const results = await searchBook('Pater noster', 'en');
		expect(results.titles.map(({ textKey }) => textKey)).not.toContain('orationes/pater-noster');
		const covered = await searchBook('Gloria Patri', 'en');
		expect(covered.titles.map(({ textKey }) => textKey)).toContain('orationes/gloria-patri');
	});
});
