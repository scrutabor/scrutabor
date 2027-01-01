import { readingIntroductionOwners } from './introductiones';
import { describe, expect, it } from 'vitest';
import { CATALOG, catalogFor } from './catalog';
import { CATALOG_ORDER } from './catalog-order';
import { startCatalog } from './start-catalog';
import { CORPUS_METRICS, TEXT_KEYS, hasText } from './corpus';
import { ORDO } from './ordo';
import { PROPER_DAYS } from './proprium';
import { DISMISSAL_TEXT_KEYS } from './dismissal';

// A vendored text a reader cannot reach is data shipped for nobody, and a
// catalogue entry with no text behind it is a dead link.
//
// One category is deliberately reachable WITHOUT a shelf. The Proper's parts
// are not listed anywhere in the menu (owner, 2026-08-18): ten cards read fine
// for one Sunday and would be five hundred for the year, and the answer is to
// fill the Ordo's own `z formularza dnia` slots from a day the reader picks.
// Until that lands the parts are reached from lemma pages — 173 of them link
// in — and by direct link, and both are real paths.
//
// That exemption is DECLARED here rather than granted by weakening the rule,
// and it is checked from both sides: a category in the list that turns out to
// be shelved after all is also an error, because a stale exemption is how a
// rule quietly stops applying.
describe('every vendored text is reachable, and every named text exists', () => {
	const shelved = new Set(CATALOG.flatMap((s) => s.texts.map((t) => `${t.category}/${t.slug}`)));
	const inOrdo = new Set([
		...ORDO.flatMap((m) => m.entries)
			.map((e) => e.text)
			.filter((k): k is string => Boolean(k)),
		...PROPER_DAYS.flatMap((day) => day.components.map((component) => component.text)),
		...DISMISSAL_TEXT_KEYS,
		...readingIntroductionOwners('epistola'),
		...readingIntroductionOwners('evangelium')
	]);

	// Reached by lemma pages and direct links instead of by a shelf.
	const UNSHELVED = new Set(['proprium']);

	it('shelves or walks past every text in the data', () => {
		for (const key of TEXT_KEYS) {
			if (UNSHELVED.has(key.split('/')[0])) continue;
			expect(shelved.has(key) || inOrdo.has(key), `${key} is on no shelf and in no movement`).toBe(
				true
			);
		}
	});

	it('keeps no exemption it no longer needs', () => {
		for (const category of UNSHELVED) {
			const onAShelf = [...shelved].filter((key) => key.startsWith(`${category}/`));
			expect(onAShelf, `${category} is exempted from needing a shelf but has one`).toEqual([]);
		}
		// And the exemption must name something real, or it is a comment.
		for (const category of UNSHELVED) {
			const vendored = TEXT_KEYS.filter((key) => key.startsWith(`${category}/`));
			expect(vendored.length, `${category} is exempted but nothing is vendored`).toBeGreaterThan(0);
		}
	});

	it('names no text it does not have', () => {
		for (const key of [...shelved, ...inOrdo]) {
			expect(hasText(key), `${key} is named but not vendored`).toBe(true);
		}
	});
});

describe('the reader metrics are the common denominator', () => {
	it('counts the exact text and formulary catalogues consumed by the app', () => {
		expect(CORPUS_METRICS.texts.total).toBe(TEXT_KEYS.length);
		expect(CORPUS_METRICS.texts.proprium).toBe(
			TEXT_KEYS.filter((key) => key.startsWith('proprium/')).length
		);
		expect(CORPUS_METRICS.formularies.total).toBe(PROPER_DAYS.length);
	});
});

// The Missal prints Adoro te devote beside Anima Christi among the thanksgiving
// prayers after Mass, and the shelf follows the book. A reorder is an editorial
// decision, not a tidy-up: whoever makes it must change this line.
describe("the prayers shelf keeps the book's order", () => {
	it('places Adoro te devote immediately after Anima Christi', () => {
		const prayers = CATALOG_ORDER.find((section) => section.category === 'orationes')?.texts ?? [];
		expect(prayers).toContain('anima-christi');
		expect(prayers[prayers.indexOf('anima-christi') + 1]).toBe('adoro-te-devote');
	});
});

describe('the start page index', () => {
	it('keeps new psalms in order and uncategorized prayers visible without empty headings', () => {
		const sections = catalogFor(new Set(['psalmi/118-he', 'orationes/benedic-domine']));
		const psalms = sections.find((s) => s.category === 'psalmi')!;
		const prayers = sections.find((s) => s.category === 'orationes')!;
		psalms.texts.push({ ...psalms.texts[0], slug: 'another-psalm' });
		prayers.texts.push({ ...prayers.texts[0], slug: 'another-prayer' });
		const [prayerTab, psalmTab] = startCatalog(sections);
		expect(psalmTab.groups.flatMap((g) => g.texts.map((t) => t.slug))).toEqual([
			'118-he',
			'another-psalm'
		]);
		expect(prayerTab.groups.map((g) => g.texts.map((t) => t.slug))).toEqual([
			['another-prayer'],
			['benedic-domine']
		]);
		expect(prayers.texts.map((t) => t.slug)).toEqual(['benedic-domine', 'another-prayer']);
	});

	it('shows prayers for the dead under Prayers even in a language with no other prayers', () => {
		const tabs = startCatalog(catalogFor(new Set(['defunctorum/requiem-aeternam'])));
		expect(tabs.map((tab) => tab.category)).toEqual(['orationes']);
		expect(tabs[0].groups).toHaveLength(1);
		expect(tabs[0].groups[0].label?.en).toBe('for the dead');
		expect(tabs[0].groups[0].texts[0].slug).toBe('requiem-aeternam');
	});
});
