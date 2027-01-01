import type { CatalogSection, CatalogText } from './catalog';
import { bindPlFields } from './polish';

interface Group {
	label?: CatalogSection['label'];
	texts: CatalogText[];
}

const topics = bindPlFields([
	{
		label: { en: 'To Our Lady', pl: 'Do Matki Bożej' },
		slugs: [
			'memorare',
			'sub-tuum-praesidium',
			'alma-redemptoris-mater',
			'ave-regina-caelorum',
			'regina-caeli',
			'salve-regina'
		]
	},
	{
		label: { en: 'Praise and thanksgiving', pl: 'Uwielbienie i dziękczynienie' },
		slugs: ['anima-christi', 'adoro-te-devote', 'te-deum']
	},
	{
		label: { en: 'To the angels', pl: 'Do aniołów' },
		slugs: ['angele-dei', 'sancte-michael']
	},
	{
		label: { en: 'At meals', pl: 'Przy posiłkach' },
		slugs: ['benedic-domine', 'agimus-tibi-gratias']
	}
]);

function prayerGroups(texts: CatalogText[], dead?: CatalogSection): Group[] {
	const remaining = new Map(texts.map((text) => [text.slug, text]));
	function take(slugs: string[]) {
		return slugs.flatMap((slug) => {
			const text = remaining.get(slug);
			remaining.delete(slug);
			return text ? [text] : [];
		});
	}

	const first = take(['pater-noster', 'ave-maria', 'gloria-patri', 'angelus-domini', 'magnificat']);
	const groups = topics.map(({ label, slugs }) => ({ label, texts: take(slugs) }));
	// New prayers without a topic still appear in the opening list.
	const opening = { texts: [...first, ...remaining.values()] };
	return [opening, ...groups, ...(dead ? [dead] : [])];
}

/** Group the start page independently of the reader's previous and next links. */
export function startCatalog(sections: CatalogSection[]) {
	const dead = sections.find((s) => s.category === 'defunctorum');
	const rank = (s: CatalogSection) =>
		s.category === 'orationes' ? 0 : s.category === 'psalmi' ? 1 : 2;
	return sections
		.filter((s) => s !== dead)
		.sort((a, b) => rank(a) - rank(b))
		.map(({ category, label, texts }) => {
			const groups: Group[] = category === 'orationes' ? prayerGroups(texts, dead) : [{ texts }];
			return { category, label, groups: groups.filter((group) => group.texts.length) };
		})
		.filter((section) => section.groups.length);
}
