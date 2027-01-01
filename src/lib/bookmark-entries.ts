import { commemorationLookup } from './commemorationes';
import { commemorationTitle, languageTextMetadataFor, textMetadataFor } from './corpus-metadata';
import type { Lang } from './i18n';
import { movementById } from './ordo';
import { bindOrphans } from './polish';
import { dayById } from './proprium';

// Bookmarks can include readings outside the home catalogue, such as a
// single prayer from the Canon, as well as a whole movement or formulary.
function titlesFor(path: string, lang: Lang) {
	const [, category, slug] = path.split('/');
	if (category === 'ordo') {
		const movement = movementById(slug);
		return movement && { title: movement.title, subtitle: movement.label[lang] };
	}
	if (category === 'formularium') {
		const day = dayById(slug);
		return day && { title: day.title.la, subtitle: day.title[lang] };
	}
	if (category === 'commemoratio') {
		const entry = commemorationLookup?.commemorations.find((item) => item.id === slug);
		return entry && { title: entry.title, subtitle: commemorationTitle(slug, lang) };
	}
	const key = path.slice(1);
	const text = textMetadataFor(key);
	const localized = languageTextMetadataFor(key, lang);
	return text && localized && { title: text.title, subtitle: localized.title };
}

export function bookmarkEntries(paths: string[], lang: Lang) {
	return paths.flatMap((path) => {
		const entry = titlesFor(path, lang);
		if (!entry) return [];
		const { title, subtitle } = entry;
		const href = '/app/' + lang + path;
		return [
			{ path, href, title, subtitle: lang === 'pl' && subtitle ? bindOrphans(subtitle) : subtitle }
		];
	});
}
