// The name comes from Luke 11:1. The reader edition has each of the
// four forms, but no standalone page for this quotation. Use its existing
// parses and localized captions, without carrying over the surrounding
// prayers, speaker instructions, alignments or editorial approvals.
import type { Analysis, GlossDocument, TextDocument, TextEntry, Word } from './corpus';
import { textKeysFor } from './corpus-metadata';
import type { Lang } from './i18n';

export interface Specimen {
	doc: TextDocument;
	gloss: GlossDocument;
	motto: boolean;
}

type Loader = (key: string, lang: Lang) => Promise<TextEntry | undefined>;

async function motto(lang: Lang, load: Loader): Promise<Specimen | null> {
	const [opening, prayer, gospel] = await Promise.all([
		load('proprium/dominica-in-quinquagesima-offertorium', lang),
		load('orationes/pater-noster', lang),
		load('proprium/sancti-bartholomaei-apostoli-evangelium', lang)
	]);
	if (!opening || !prayer || !gospel) return null;
	const tokens = [
		[opening, 'w003', 'Dómine', ','],
		[opening, 'w004', 'doce', ''],
		[prayer, 'w041', 'nos', ''],
		[gospel, 'w008', 'oráre', '.']
	] as const;
	const words: Word[] = [];
	const captions: string[] = [];
	for (const [entry, sourceId, form, post] of tokens) {
		const word = entry.text.segments.flatMap((s) => s.words ?? []).find((w) => w.id === sourceId);
		const caption = entry.gloss.words[sourceId]?.gloss;
		if (!word || word.form !== form || !caption) return null;
		words.push({
			id: 'w00' + (words.length + 1),
			form: word.form,
			lemma: word.lemma,
			morph: word.morph,
			post
		});
		captions.push(caption);
	}
	const analysis: Analysis = { confidence: 'high', review: 'pending', sources: ['editorial'] };
	const id = 'landing.luke-11-1';
	// The four individual captions also read in sentence order in both editions.
	const translation = captions[0] + ', ' + captions.slice(1).join(' ') + '.';
	return {
		motto: true,
		doc: {
			id,
			schema_version: opening.text.schema_version,
			title: 'Doce Nos',
			status: 'draft',
			analysis_defaults: analysis,
			segments: [{ id: 's01', type: 'verse', words }]
		},
		gloss: {
			text: id,
			schema_version: opening.gloss.schema_version,
			lang,
			status: 'draft',
			analysis_defaults: analysis,
			segments: { s01: { translation } },
			words: Object.fromEntries(words.map(({ id }, i) => [id, { gloss: captions[i] }]))
		}
	};
}

// A partial language can still demonstrate a complete verse from its own shelf.
export async function pickSpecimen(lang: Lang, load: Loader): Promise<Specimen | null> {
	const preferred = await motto(lang, load);
	if (preferred) return preferred;
	for (const key of textKeysFor(lang)) {
		const entry = await load(key, lang);
		if (!entry) continue;
		const verse = entry.text.segments.find(
			(s) => s.type === 'verse' && s.words?.length && entry.gloss.segments[s.id]
		);
		if (!verse?.words) continue;
		const ids = new Set(verse.words.map((w) => w.id));
		return {
			motto: false,
			doc: { ...entry.text, segments: [verse] },
			gloss: {
				...entry.gloss,
				about: undefined,
				about_citations: undefined,
				segments: { [verse.id]: entry.gloss.segments[verse.id] },
				words: Object.fromEntries(Object.entries(entry.gloss.words).filter(([id]) => ids.has(id)))
			}
		};
	}
	return null;
}
