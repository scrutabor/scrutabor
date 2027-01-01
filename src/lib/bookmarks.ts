import { readStored, writeStored } from './storage';

const key = 'scrutabor-bookmarks';
const pathPattern =
	/^\/(?:orationes|ordinarium|defunctorum|litaniae|psalmi|ordo|formularium|commemoratio)\/[a-z0-9][a-z0-9-]*$/;

function isReading(path: unknown): path is string {
	return typeof path === 'string' && pathPattern.test(path);
}

export function parseBookmarks(raw: string | null): string[] {
	try {
		const values: unknown = JSON.parse(raw ?? '[]');
		return Array.isArray(values) ? [...new Set(values.filter(isReading))] : [];
	} catch {
		return [];
	}
}

export function readBookmarks() {
	return parseBookmarks(readStored(key));
}

export function toggleBookmark(items: string[], path: string) {
	if (!isReading(path)) return items;
	const next = items.includes(path) ? items.filter((item) => item !== path) : [path, ...items];
	writeStored(key, JSON.stringify(next));
	return next;
}
