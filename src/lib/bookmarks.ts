import type { Lang } from './i18n';
import { readStored, writeStored } from './storage';

export interface Bookmark {
	path: string;
	title: string;
}
const key = 'scrutabor-bookmarks';
const pathPattern =
	/^\/(?:en|pl)\/(?:orationes|ordinarium|defunctorum|litaniae|psalmi|proprium|ordo|formularium|commemoratio)\/[a-z0-9][a-z0-9-]*$/;

export function parseBookmarks(raw: string | null): Bookmark[] {
	try {
		const values: unknown = JSON.parse(raw ?? '[]');
		if (!Array.isArray(values)) return [];
		return values.filter(
			(v): v is Bookmark =>
				!!v &&
				typeof v.path === 'string' &&
				pathPattern.test(v.path) &&
				typeof v.title === 'string' &&
				!!v.title
		);
	} catch {
		return [];
	}
}

// Use book paths, never the origin, folder name, word query or liturgical date.
export function bookmarkKey(lang: Lang, path: string) {
	return '/' + lang + path;
}
export function readBookmarks() {
	return parseBookmarks(readStored(key));
}
export function updateBookmarks(items: Bookmark[], path: string, title?: string) {
	const next = items.filter((item) => item.path !== path);
	if (title && pathPattern.test(path)) next.unshift({ path, title });
	writeStored(key, JSON.stringify(next));
	return next;
}
