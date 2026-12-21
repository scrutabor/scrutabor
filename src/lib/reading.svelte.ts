import { browser } from '$app/environment';
import { readStored, writeStored } from '$lib/storage';

/** The text size, as three steps rather than a slider: it is set once and
 * it wants to be predictable, and three named values are testable in a way
 * a continuum is not. Mirrored by the pre-paint script in app.html, which
 * has to resolve the choice before anything is drawn — a reader who asked
 * for large print should not watch the page start small.
 *
 * The knob is the ROOT font size, so the whole book follows and not only
 * the Latin. It was --reading at first — the reading face alone — and the
 * owner was right that this is wrong: someone who cannot read a prayer at
 * the default cannot read the CATALOGUE at it either, nor the word panel,
 * nor the grammar. A setting called "text size" that reaches one surface
 * is a half-measure, and on the pages with no Latin on them it looked
 * broken, which is how the fault was found.
 *
 * Everything in this app is sized in rem, so scaling the root carries all
 * of it, and --reading stays 1.45rem: the reading face keeps its
 * proportion to the interface rather than being pinned to a number of
 * pixels. Media queries are unaffected — a rem in a media query is
 * measured against the browser's initial size, not this one — so the
 * breakpoints do not move under the reader. */
export const STEPS = {
	normal: '100%',
	larger: '120%',
	largest: '140%'
} as const;

export type Step = keyof typeof STEPS;
export const ORDER: Step[] = ['normal', 'larger', 'largest'];

export const appearances = ['auto', 'light', 'dark'] as const;
export const spacings = ['compact', 'standard', 'relaxed'] as const;
type Appearance = (typeof appearances)[number];
type Spacing = (typeof spacings)[number];

export function resolveTheme(choice: Appearance, prefersDark: boolean) {
	return choice === 'auto' ? (prefersDark ? 'dark' : 'light') : choice;
}

export function readPreferences(get: (key: string) => string | null) {
	const theme = get('scrutabor-theme');
	const step = get('scrutabor-reading');
	const spacing = get('scrutabor-spacing');
	return {
		appearance: (theme === 'church'
			? 'dark'
			: theme === 'light' || theme === 'dark'
				? theme
				: 'auto') as Appearance,
		size: step && Object.hasOwn(STEPS, step) ? (step as Step) : ('normal' as const),
		spacing: (spacing === 'compact' || spacing === 'relaxed' ? spacing : 'standard') as Spacing,
		numbers: get('scrutabor-numbers') !== 'off'
	};
}

const defaults = readPreferences(() => null);
export const reading = $state({ ...defaults });
let initialized = false;

function applyTheme() {
	const theme = resolveTheme(
		reading.appearance,
		matchMedia('(prefers-color-scheme: dark)').matches
	);
	document.documentElement.dataset.theme = theme;
	document
		.querySelector('meta[name="theme-color"]')
		?.setAttribute('content', theme === 'dark' ? '#1b1b1d' : '#ffffff');
}

function apply() {
	const root = document.documentElement;
	root.dataset.reading = reading.size;
	root.style.fontSize = STEPS[reading.size];
	root.dataset.spacing = reading.spacing;
	root.dataset.numbers = reading.numbers ? 'on' : 'off';
	applyTheme();
}

/** One listener per document, including the folder edition's route changes. */
export function watchReading() {
	if (!browser) return;
	if (!initialized) {
		Object.assign(reading, readPreferences(readStored));
		initialized = true;
	}
	apply();
	const system = matchMedia('(prefers-color-scheme: dark)');
	system.addEventListener('change', applyTheme);
	return () => system.removeEventListener('change', applyTheme);
}

export function changeReading(next: Partial<typeof defaults> = defaults) {
	Object.assign(reading, next);
	apply();
	writeStored('scrutabor-reading', reading.size);
	writeStored('scrutabor-spacing', reading.spacing);
	writeStored('scrutabor-numbers', reading.numbers ? 'on' : 'off');
	writeStored('scrutabor-theme', reading.appearance);
}
