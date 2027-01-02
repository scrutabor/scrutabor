// The educational surfaces around the reading view: lemma pages,
// grammar-concept pages, and the landing.
import pkg from '../package.json' with { type: 'json' };
import rootManifest from '../src/lib/data/manifest.json' with { type: 'json' };
import englishManifest from '../src/lib/data/languages/en/manifest.json' with { type: 'json' };
import polishManifest from '../src/lib/data/languages/pl/manifest.json' with { type: 'json' };
import { CATALOG_ORDER } from '../src/lib/catalog-order';
import { CONCEPTS } from '../src/lib/grammar';
import { atRoute, bare as bareTest, expect, offlineUrl, settled, test } from './fixtures';

const LATIN_TITLES = new Map(
	rootManifest.texts.map((text) => [text.id.replace('.', '/'), text.title])
);
const LANGUAGE_TITLES = {
	pl: new Map(polishManifest.texts.map((text) => [text.id.replace('.', '/'), text.title])),
	en: new Map(englishManifest.texts.map((text) => [text.id.replace('.', '/'), text.title]))
};

test(
	'the next Mass leads the start page above the responsive prayer index',
	{ tag: '@commit' },
	async ({ page }) => {
		await page.goto('/app/pl');
		await expect(page.locator('a.flow svg')).toHaveCount(1);
		const filters = page.locator('.catalog [role=radio]');
		await expect(filters).toHaveText(['Modlitwy', 'Psalmy', 'Litanie', 'Msza']);
		const entries = page.locator('.catalog section:visible a');
		for (const width of [320, 390, 768, 1024, 1280, 1920, 3840]) {
			await page.setViewportSize({ width, height: 1000 });
			const lead = (await page.locator('a.flow').boundingBox())!;
			const hero = (await page.locator('.catalog-hero').boundingBox())!;
			const first = (await filters.first().boundingBox())!;
			const primary = (await entries.first().boundingBox())!;
			const secondary = (await entries.nth(1).boundingBox())!;
			expect(hero.y).toBeLessThan(120);
			expect(lead.y + lead.height).toBeLessThanOrEqual(first.y);
			expect(first.y + first.height).toBeLessThanOrEqual(primary.y);
			expect(lead.x).toBeCloseTo(primary.x, 0);
			if (width < 650) {
				expect(secondary.x).toBeCloseTo(primary.x, 0);
				expect(secondary.y).toBeCloseTo(primary.y + primary.height, 0);
			} else {
				expect(secondary.x).toBeGreaterThan(primary.x + primary.width + 20);
				expect(secondary.y).toBeCloseTo(primary.y, 0);
			}
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
				width
			);
		}
	}
);

test.describe('the local Mass on the start page', () => {
	test.use({ timezoneId: 'Europe/Warsaw' });
	test(
		'a local feast outranks the previous Sunday and an earlier visit',
		{ tag: '@commit' },
		async ({ page }) => {
			await page.clock.setFixedTime(new Date('2026-12-20T23:15:00Z'));
			await page.goto('/app/en/ordo?dies=2026-12-20');
			await page.goto('/app/en');
			await expect(page.locator('.catalog-hero h1')).toHaveText('Saint Thomas the Apostle');
			await expect(page.locator('.mass-date')).toContainText('21 December 2026');
			await expect(page.locator('a.flow')).toHaveAttribute('href', '/app/en/ordo?dies=2026-12-21');
			await page.locator('a.flow').click();
			await expect(page).toHaveURL(atRoute('/app/en/ordo', '?dies=2026-12-21'));
			await expect(page.locator('.choice-title')).toContainText('Saint Thomas');
		}
	);
	test(
		'the local date rolls over and a resumed page catches up',
		{ tag: '@commit' },
		async ({ page }) => {
			await page.clock.install({ time: new Date('2026-12-21T22:59:45Z') });
			await page.goto('/app/en');
			const date = page.locator('.mass-date time');
			await expect(date).toHaveAttribute('datetime', '2026-12-21');
			await page.clock.fastForward(20000);
			await expect(date).toHaveAttribute('datetime', '2026-12-24');
			await expect(page.locator('.catalog-hero h1')).toHaveText(
				'Vigil of the Nativity of the Lord'
			);
			await page.clock.setSystemTime(new Date('2026-12-24T23:10:00Z'));
			await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
			await expect(date).toHaveAttribute('datetime', '2026-12-25');
			await page.locator('.mass-date').click();
			await page.locator('input[value="nativitas-domini-in-nocte"]').check();
			await page.locator('.confirm-actions .primary').click();
			await expect(page).toHaveURL(
				atRoute('/app/en/ordo', '?dies=2026-12-25&missa=nativitas-domini-in-nocte')
			);
		}
	);
});

test.describe('west of UTC', () => {
	test.use({ timezoneId: 'America/Los_Angeles' });
	test(
		'the start page keeps the Vigil until local midnight',
		{ tag: '@commit' },
		async ({ page }) => {
			await page.clock.setFixedTime(new Date('2026-12-25T06:00:00Z'));
			await page.goto('/app/pl');
			await expect(page.locator('.mass-date time')).toHaveAttribute('datetime', '2026-12-24');
			await expect(page.locator('.catalog-hero h1')).toContainText('Wigilia Narodzenia Pańskiego');
			await page.locator('.rail-items button').nth(1).click();
			await expect(page.locator('dialog .mass-entry.ordo')).toHaveAttribute(
				'href',
				'/app/pl/ordo?dies=2026-12-24'
			);
		}
	);
});

test(
	'the six opening prayers remain together when a bookmark is added or removed',
	{ tag: '@commit' },
	async ({ page }) => {
		await page.goto('/app/en');
		const opening = page
			.locator('.catalog section:visible .entries')
			.first()
			.locator('.entry:nth-child(-n+6)');
		const titles = [
			'Pater noster',
			'Ave María',
			'Glória Patri',
			'Ángelus Dómini',
			'Magníficat',
			'Signum crucis'
		];
		await expect(opening.locator('[lang=la]')).toHaveText(titles);
		await opening.nth(1).click();
		const save = page.locator('.book-top .save');
		await save.click();
		await expect(save).toHaveAttribute('aria-pressed', 'true');
		await page.locator('.trail .home').click();
		const marks = page.locator('section.bookmarks');
		await expect(marks).toContainText('Bookmarks');
		await expect(opening.locator('[lang=la]')).toHaveText(titles);
		await expect(marks.locator('a')).toHaveAttribute('href', '/app/en/orationes/ave-maria');
		await marks.locator('button').click();
		await page.locator('dialog .saved-row button').click();
		await page.keyboard.press('Escape');
		await expect(marks).toHaveCount(0);
		await expect(opening.locator('[lang=la]')).toHaveText(titles);
	}
);

bareTest(
	'the bookmark waits for the prayer address on a cold load @online',
	{ tag: '@commit' },
	async ({ page }) => {
		let release!: () => void;
		const scripts = new Promise<void>((resolve) => (release = resolve));
		await page.route('**/_app/immutable/**/*.js', async (route) => {
			await scripts;
			await route.continue();
		});
		const save = page.locator('.book-top .save');
		try {
			await page.goto('/app/pl/orationes/ave-maria', { waitUntil: 'domcontentloaded' });
			await expect(save).toBeVisible();
			await expect(page.locator('html')).not.toHaveAttribute('data-hydrated', 'true');
			await expect(save).toBeDisabled();
		} finally {
			release();
		}
		await expect(save).toBeEnabled();
		await save.click();
		await expect(save).toHaveAttribute('aria-pressed', 'true');
		await page.locator('.trail .home').click();
		await expect(page.locator('section.bookmarks a')).toHaveAttribute(
			'href',
			'/app/pl/orationes/ave-maria'
		);
	}
);

// The frame is the book's binding: a reader leaving a prayer for the index,
// the grammar or the bibliography must not watch the page change width. It
// drifted once already — four pages carried their own prose caps (30, 32, 34
// and 38rem) and the catalogue widened its own frame to 88rem — so the
// invariant is measured rather than remembered.
test('every page holds the same frame, and prose the same measure', async ({ page }) => {
	const ROUTES = [
		'/app/pl',
		'/app/pl/ordo',
		'/app/pl/orationes/pater-noster',
		'/app/pl/litaniae/lauretanae',
		'/app/pl/psalmi/118-he',
		'/app/pl/lemma?l=noster',
		'/app/pl/grammatica',
		'/app/pl/grammatica/vocativus',
		'/app/pl/grammatica/pronuntiatio',
		'/app/pl/editio',
		'/app/pl/bibliographia',
		'/app/pl/search'
	];
	await page.setViewportSize({ width: 1512, height: 1000 });

	const frames: Record<string, number> = {};
	const measures: Record<string, number> = {};
	for (const route of ROUTES) {
		await page.goto(route);
		const seen = await page.evaluate(() => {
			const el = document.querySelector('.page')!;
			const box = el.getBoundingClientRect();
			const cs = getComputedStyle(el);
			const prose = document.querySelector('main .what, main .spot, main .fine');
			return {
				frame: box.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
				prose: prose ? prose.getBoundingClientRect().width : null
			};
		});
		frames[route] = Math.round(seen.frame);
		if (seen.prose !== null) measures[route] = Math.round(seen.prose);
	}

	const reference = frames['/app/pl/orationes/pater-noster'];
	expect(reference).toBeGreaterThan(700);
	for (const [route, width] of Object.entries(frames)) {
		expect(`${route}: ${width}`).toBe(`${route}: ${reference}`);
	}

	// Prose is narrower than the frame on purpose, but it is ONE width.
	const proseWidths = Object.values(measures);
	expect(proseWidths.length).toBeGreaterThan(2);
	for (const [route, width] of Object.entries(measures)) {
		expect(`${route}: ${width}`).toBe(`${route}: ${proseWidths[0]}`);
		expect(width).toBeLessThan(reference);
	}
});

test(
	'section breadcrumbs open the matching shelf and leave the menu closed',
	{ tag: '@commit' },
	async ({ page }) => {
		await page.setViewportSize({ width: 1200, height: 800 });
		for (const [path, label, category, tab, entry] of [
			['ordo', 'Msza', 'ordinarium', 'Msza', 'credo'],
			['orationes/pater-noster', 'Modlitwy', 'orationes', 'Modlitwy', 'pater-noster'],
			['litaniae/lauretanae', 'Modlitwy', 'litaniae', 'Litanie', 'lauretanae'],
			['defunctorum/requiem-aeternam', 'Modlitwy', 'orationes', 'Modlitwy', 'requiem-aeternam'],
			['psalmi/118-he', 'Psalmy', 'psalmi', 'Psalmy', '118-he']
		]) {
			await page.goto('/app/pl/' + path);
			const link = page.locator('.trail .section a');
			await expect(link).toHaveText(label);
			await link.click();
			await expect(page).toHaveURL(atRoute('/app/pl', '?section=' + category));
			await expect(page.locator('dialog[open]')).toHaveCount(0);
			await expect(
				page.locator('.catalog').getByRole('radio', { name: tab, exact: true })
			).toBeChecked();
			await expect(page.locator('.catalog a[href$="/' + entry + '"]')).toBeVisible();
			await expect(page.locator('.epigraph')).toHaveCount(0);
		}
		await page.locator('.catalog a[href$="/psalmi/118-he"]').click();
		await expect(page.locator('h1')).toHaveText('Psalmus 118, HE');
		await page.goto('/app/pl/psalmi/118-he?v=34');
		await expect(page.locator('#v34.cited')).toContainText('scrutábor');
	}
);

test('lemma page shows head, senses, derivatives and concordance', async ({ page }) => {
	await page.goto('/app/pl/lemma?l=panis');
	await expect(page.locator('h1')).toHaveText('panis');
	await expect(page.locator('.head')).toContainText('panis, panis');
	await expect(page.locator('.head')).toContainText('m.');
	await expect(page.locator('[aria-labelledby="lemma-entry-label"]')).toContainText('chleb');
	await expect(page.locator('.grammar')).toHaveText('rzeczownik, deklinacja III');
	await expect(page.locator('.derivatives')).toContainText('kompan, kompania');
	await expect(page.locator('a[href="/app/pl/orationes/pater-noster?w=w022"]')).toHaveText('Panem');
});

test('the lemma page reserves its shape while the entry is loading @online', async ({ page }) => {
	let release!: () => void;
	const held = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/_app/immutable/corpus/lemma-data.*.js', async (route) => {
		await held;
		await route.continue();
	});

	await page.goto('/app/pl/lemma?l=panis');
	const loader = page.locator('[data-content-loader="lemma"]');
	await expect(loader).toBeVisible();
	await expect(page.locator('main')).toHaveAttribute('aria-busy', 'true');
	await expect(page.getByRole('status')).toHaveText('Wczytywanie hasła…');
	const reserved = await loader.boundingBox();
	expect(reserved).not.toBeNull();
	expect(reserved!.height).toBeGreaterThan(300);

	release();
	await expect(page.locator('h1')).toHaveText('panis');
	await expect(loader).toHaveCount(0);
});

test('lemma summary shares the word panel hierarchy without becoming a panel', async ({ page }) => {
	await page.goto('/app/pl/lemma?l=scrutor');
	const identity = page.locator('main > .identity');
	await expect(identity.locator('h1')).toHaveText('scrutor');
	await expect(identity.locator('.pron')).toContainText('/ˈskru.tɔr/');
	await expect(page.locator('.lexical-summary .layer-label')).toHaveText([
		'hasło',
		'gramatyka',
		'w polszczyźnie'
	]);
	await expect(page.locator('.lexical-summary .head')).toContainText(
		'scrutor, scrutári, scrutátus sum — badać, przeszukiwać, dociekać'
	);
	await expect(page.locator('aside')).toHaveCount(0);
	const summary = await page.locator('.lexical-summary').evaluate((element) => {
		const style = getComputedStyle(element);
		const rows = [...element.querySelectorAll('.layer')];
		const labels = rows.map((row) => row.querySelector('.layer-label')!.getBoundingClientRect());
		const bodies = rows.map((row) => row.querySelector('.layer-body')!.getBoundingClientRect());
		return {
			background: style.backgroundColor,
			pageBackground: getComputedStyle(document.body).backgroundColor,
			labelRights: labels.map((label) => label.right),
			bodyLefts: bodies.map((body) => body.left)
		};
	});
	expect(summary.background).not.toBe(summary.pageBackground);
	expect(new Set(summary.bodyLefts).size).toBe(1);
	for (const labelRight of summary.labelRights) {
		expect(labelRight).toBeLessThanOrEqual(summary.bodyLefts[0]);
	}
});

for (const lang of ['pl', 'en']) {
	for (const [lemma, lookup] of [
		['oro', 'oro'],
		['hic_adverbium', 'hic'],
		['edo_proferre', 'edo']
	]) {
		test(`${lang}: the external dictionary looks up ${lemma} without its discriminator`, async ({
			page
		}) => {
			await page.goto(`/app/${lang}/lemma?l=${lemma}`);
			const logeion = page.locator('.external a');
			await expect(logeion).toHaveAttribute('href', `https://logeion.uchicago.edu/${lookup}`);
			await expect(logeion).toHaveAttribute('target', '_blank');
			await expect(logeion).toHaveAttribute('rel', /noopener/);
		});
	}
}

test('the lemma page displays its liturgical headword', async ({ page }) => {
	// the key is bare and normalized (Ioannes); the reader sees it accented
	await page.goto('/app/pl/lemma?l=Ioannes');
	await expect(page.locator('h1')).toHaveText('Ioánnes');
});

test('preposition headings identify the selected form and keep its alternatives', async ({
	page
}) => {
	for (const [lemma, entry] of [
		['e', 'e'],
		['ex', 'e, ex'],
		['ab', 'a, ab']
	]) {
		await page.goto('/app/pl/lemma?l=' + lemma);
		await expect(page.locator('h1')).toHaveText(lemma);
		await expect(page.locator('.lexical-summary .head i')).toHaveText(entry);
	}
});

test('a global lemma note does not pretend that a verse is present', async ({ page }) => {
	await page.goto('/app/pl/lemma?l=intellectus');
	await expect(page.locator('.note')).toHaveText(
		'Od intellégere — rozumieć, pojmować, rozeznawać.'
	);
	await expect(page.locator('.note')).not.toContainText('w tym wersecie');

	await page.goto('/app/pl/psalmi/118-he?w=w014');
	await expect(page.locator('aside .gloss')).toHaveText('zrozumienie');
	await expect(page.locator('aside .explanation')).toHaveCount(0);
});

test('grammatica index lists the concept tranche in groups', async ({ page }) => {
	await page.goto('/app/pl/grammatica');
	await expect(page.locator('h1')).toHaveText('Gramatyka');
	await expect(page.locator('.card')).toHaveCount(11);
	await expect(page.locator('h2', { hasText: 'przypadki' })).toBeVisible();
	await expect(page.locator('a[href="/app/pl/grammatica/ablativus"]')).toBeVisible();
	await expect(page.locator('a[href="/app/pl/grammatica/pronuntiatio"]')).toHaveText(
		/wymowa\s+pronuntiatio/
	);
});

test('reference-page titles consistently begin with a capital letter', async ({ page }) => {
	const routes = [
		'search',
		'grammatica',
		'grammatica/pronuntiatio',
		'bibliographia',
		'editio',
		...CONCEPTS.map((concept) => `grammatica/${concept.id}`)
	];
	for (const lang of ['pl', 'en'] as const) {
		for (const route of routes) {
			await page.goto(`/app/${lang}/${route}`);
			const heading = (await page.locator('h1').textContent())!.trim();
			const firstLetter = heading.match(/\p{L}/u)?.[0];
			expect(firstLetter, `${lang}/${route}: ${heading}`).toBe(
				firstLetter?.toLocaleUpperCase(lang)
			);
		}
	}
});

test('the prayer-book trail uses one stable local home', { tag: '@commit' }, async ({ page }) => {
	// The corner held ONE link, the way back — so the grammar pages, whose
	// way back is their own index, relabelled it, and on those pages the
	// book appeared to have been renamed "gramatyka" (owner, 2026-08-07).
	// The name of the book is not a navigation control and does not move.
	await page.goto('/app/pl/grammatica/nominativus');
	const trail = page.locator('nav .trail');
	await expect(trail.locator('li')).toHaveCount(3);
	await expect(trail.locator('[aria-current=page]')).toHaveText('Mianownik');
	await expect(trail.locator('a.home')).toHaveAttribute('href', '/app/pl');
	await expect(trail.locator('a.home')).toHaveAttribute('aria-label', 'strona główna modlitewnika');
	await expect(trail.locator('a').last()).toHaveText('Gramatyka');

	// The last crumb is the way up; one level up only local home remains.
	await trail.locator('a').last().click();
	await expect(page).toHaveURL(atRoute('/app/pl/grammatica'));
	await expect(page.locator('nav .trail a')).toHaveCount(1);
	await expect(page.locator('nav .trail button')).toHaveCount(0);
	await expect(page.locator('nav .trail a.home')).toHaveAttribute('href', '/app/pl');

	// The Ordo's movements are the other page one level down, and they used
	// a device of their own for it — a centred link under the nav — so the
	// same question was answered two ways on two pages (owner, 2026-08-07).
	// One device now, and this crumb declares its language: it is Latin in
	// a Polish interface, and the Polish typography sweep decides what a
	// line is governed by from the nearest [lang].
	await page.goto('/app/pl/ordo/offertorium');
	const ordo = page.locator('nav .trail');
	await expect(ordo.locator('li')).toHaveCount(4);
	await expect(ordo.locator('.section a')).toHaveText('Msza');
	await expect(ordo.locator('[aria-current=page]')).toHaveText('Offertórium');
	await expect(ordo.locator('a').last()).toHaveText('Ordo Missæ');
	await expect(ordo.locator('a').last()).toHaveAttribute('lang', 'la');
	// The new navigation uses the proper name in mixed case.
	expect(await ordo.locator('a').last().innerText()).toBe('Ordo Missæ');
	await ordo.locator('a').last().click();
	await expect(page).toHaveURL(atRoute('/app/pl/ordo'));
});

test(
	'the home control keeps its place and centres every crumb',
	{ tag: '@commit' },
	async ({ page }) => {
		const box = async (selector: string) => {
			const rect = await page.locator(selector).boundingBox();
			expect(rect).not.toBeNull();
			return rect!;
		};
		const centre = (rect: { y: number; height: number }) => rect.y + rect.height / 2;

		await page.goto('/app/pl/orationes/gloria-patri');
		const plainHome = await box('nav .trail a.home');

		for (const url of ['/app/pl/grammatica/nominativus', '/app/pl/ordo/offertorium']) {
			await page.goto(url);
			const home = await box('nav .trail a.home');
			const separator = await box('nav .trail .sep');
			const parent = await box('nav .trail li.parent a');
			const current = await box('nav .trail [aria-current=page]');
			expect(Math.abs(centre(current) - centre(home))).toBeLessThan(1);

			expect(home.x).toBeCloseTo(plainHome.x, 1);
			expect(home.y).toBeCloseTo(plainHome.y, 1);
			expect(Math.abs(centre(separator) - centre(home))).toBeLessThan(1);
			expect(Math.abs(centre(parent) - centre(home))).toBeLessThan(1);
		}
	}
);

test(
	'the home control opens the catalogue in every edition',
	{ tag: '@commit' },
	async ({ page }) => {
		await page.goto('/app/pl/lemma?l=scrutor');
		const home = page.locator('nav .trail a.home');
		await expect(home).toHaveAttribute('href', '/app/pl');
		await home.click();
		await expect(page).toHaveURL(atRoute('/app/pl'));
		await expect(page.locator('.flow-title')).toHaveText('Ordo Missæ');
	}
);

test('the downloaded copy is dressed before its script runs @folder', async ({
	browser
}, testInfo) => {
	// It replaced a test that read the prerendered HTML of a folder page, and
	// the folder has no prerendered pages any more. What is worth holding in
	// its place is the property that replaced it: the shell LINKS the one
	// stylesheet rather than letting the runtime inject it. Injected, the
	// document computes its styles twice — the browser's defaults, then ours —
	// and `body` carries a quarter second `color` transition for the theme
	// toggle, so every page in the copy opened by fading up from black. With
	// scripting off nothing can inject anything, which is exactly the state
	// that tells the two apart.
	const page = await browser.newPage({ javaScriptEnabled: false });
	const root = testInfo.config.configFile!.replace(/[/\\][^/\\]+$/, '');
	await page.goto(offlineUrl(root, '/app/pl'));
	const ground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
	expect(ground, 'the stylesheet supplies the reader background').toBe('rgb(255, 255, 255)');
	await expect(page.locator('body')).toHaveCSS('color', 'rgb(25, 25, 25)');
	await page.close();
});

bareTest('a failed application chunk releases the stored-mode hold @online', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('docenos-help', '0'));
	await page.route('**/_app/immutable/**/*.js', (route) => route.abort());
	await page.goto('/app/pl/orationes/pater-noster');

	await expect(page.locator('html')).not.toHaveAttribute('data-hydrated', 'true');
	await expect(page.locator('main')).toContainText('Sanctificétur');
	await expect(page.locator('main')).toBeVisible({ timeout: 5_000 });
});

test('every page heading clears its last navigation or Mass control', async ({ page }) => {
	const gaps: Record<string, number> = {};
	for (const url of [
		'/app/pl/ordo', // an index
		'/app/pl/ordo/offertorium', // the flow
		'/app/pl/ordinarium/credo', // a reading page
		'/app/pl/formularium/dominica-i-adventus', // a complete formulary
		'/app/pl/grammatica/nominativus', // one level down
		'/app/pl/lemma?l=mater', // a lemma
		'/app/pl/editio' // the colophon
	]) {
		await page.goto(url);
		await expect(page.locator('h1')).toBeVisible();
		gaps[url] = await page.evaluate(() => {
			const nav = (
				document.querySelector('.mass-tools') ?? document.querySelector('.book-top')!
			).getBoundingClientRect();
			return Math.round(document.querySelector('h1')!.getBoundingClientRect().top - nav.bottom);
		});
	}
	for (const [url, gap] of Object.entries(gaps)) {
		expect(gap, url).toBeGreaterThanOrEqual(16);
		expect(gap, url).toBeLessThanOrEqual(52);
	}
	expect(gaps['/app/pl/ordo']).toBe(gaps['/app/pl/ordo/offertorium']);
});

bareTest(
	'a complete formulary remains readable when application scripts fail @online',
	async ({ page }) => {
		await page.route('**/_app/immutable/**/*.js', (route) => route.abort());
		await page.goto('/app/pl/formularium/dominica-i-adventus');
		await expect(page.locator('html')).not.toHaveAttribute('data-hydrated', 'true');
		await expect(page.locator('h1')).toHaveText('Dominica I Adventus');
		await expect(page.locator('main')).toContainText('Ad te levávi');
		// Ten proper parts and the shared Preface of the Holy Trinity.
		await expect(page.locator('.proper-part')).toHaveCount(11);
	}
);

test('static page links request documents and never route data sidecars @online', async ({
	page
}) => {
	const requests: { path: string; document: boolean }[] = [];
	page.on('request', (request) => {
		const url = new URL(request.url());
		if (url.origin !== 'http://localhost:4173') return;
		requests.push({ path: url.pathname, document: request.isNavigationRequest() });
	});
	await page.goto('/app/pl');
	requests.length = 0;
	await page.locator('.catalog a[href="/app/pl/orationes/pater-noster"]').click();
	await expect(page.locator('h1')).toHaveText('Pater noster');

	expect(requests.some(({ path }) => path.endsWith('/__data.json'))).toBe(false);
	expect(requests).toContainEqual({ path: '/app/pl/orationes/pater-noster', document: true });
});

test('a complete formulary fragment opens the named part', async ({ page }) => {
	const id = 'text-proprium-dominica-i-adventus-evangelium';
	await page.goto(`/app/pl/formularium/dominica-i-adventus#${id}`);
	const part = page.locator(`#${id}`);
	await expect(part).toContainText('Evangélium');
	await expect(part).toBeInViewport();
	await page.setViewportSize({ width: 1280, height: 900 });
	const edges = await part.locator('.part-heading').evaluate((heading) => {
		const textEdge = (element: Element) => {
			const range = document.createRange();
			range.selectNodeContents(element);
			return range.getBoundingClientRect().left;
		};
		return [textEdge(heading.querySelector('h2')!), textEdge(heading.querySelector('p')!)];
	});
	expect(edges[0]).toBeCloseTo(edges[1], 0);
});

test('a followed link into a part opens on that part', async ({ page }) => {
	// Followed, not typed: the downloaded edition answers a followed link
	// with a scroll to the top, and once answered the fragment after that
	// top reset instead of before it — so every Ordo title into a Proper
	// part opened the formulary at its head. A goto never sets that intent.
	await page.goto('/app/pl/ordo/catechumenorum?dies=2025-11-30');
	const id = 'text-proprium-dominica-i-adventus-evangelium';
	await page.locator(`a.part-title[href*="${id}"]`).first().click();
	const part = page.locator(`#${id}`);
	await expect(part).toContainText('Evangélium');
	await expect(part).toBeInViewport();
});

test('a concept example deep-links into the prayer', async ({ page }) => {
	await page.goto('/app/en/grammatica/deponens');
	await expect(page.locator('h1')).toHaveText('Deponent');
	await expect(page.locator('.latin-name')).toHaveText('verbum deponens');
	await page.locator('a[href="/app/en/ordinarium/confiteor?w=w001"]').click();
	await expect(page.locator('aside .form')).toHaveText('Confíteor');
	await expect(page.locator('.word.selected')).toBeInViewport();
});

bareTest(
	'the full start page index works without application scripts @online',
	{ tag: '@commit' },
	async ({ page }) => {
		await page.route('**/_app/immutable/**/*.js', (route) => route.abort());
		await page.goto('/app/en');
		const catalog = page.locator('.catalog');
		await expect(catalog.locator('.filters')).toHaveCount(0);
		await expect(catalog.getByRole('heading', { name: /^for the dead$/i, level: 3 })).toBeVisible();
		await expect(catalog.getByRole('heading', { name: /^psalms$/i, level: 2 })).toBeVisible();
		await expect(page.locator('.catalog .entry:visible')).toHaveCount(
			CATALOG_ORDER.flatMap((s) => s.texts).length
		);
	}
);

test(
	'landing shows the catalog and separates reference pages from edition status',
	{ tag: '@commit' },
	async ({ page }) => {
		await page.goto('/app/pl');
		const catalog = page.locator('.catalog');
		await expect(catalog.locator('details')).toHaveCount(0);
		const prayers = catalog.getByRole('radio', { name: 'Modlitwy' });
		await expect(prayers).toBeChecked();
		await expect(catalog.locator('a[href$="/sancte-michael"]')).toBeVisible();
		await expect(catalog.getByRole('heading', { name: /^za zmarłych$/i, level: 3 })).toBeVisible();
		await expect(catalog.locator('a[href$="/requiem-aeternam"]')).toBeVisible();
		await expect(catalog.locator('a[href$="/de-profundis"]')).toBeVisible();
		const psalm = catalog.locator('a[href$="/psalmi/118-he"]');
		await expect(psalm).toBeHidden();
		await prayers.press('ArrowRight');
		await expect(catalog.getByRole('radio', { name: 'Psalmy' })).toBeFocused();
		await expect(psalm).toBeVisible();
		await expect(catalog.locator('a[href$="/de-profundis"]')).toBeHidden();
		await catalog.getByRole('radio', { name: 'Litanie' }).click();
		await expect(catalog.locator('a[href$="/lauretanae"]')).toBeVisible();
		await catalog.getByRole('radio', { name: 'Msza' }).click();
		await expect(catalog.locator('a[href$="/credo"]')).toBeVisible();
		await prayers.click();
		// exactly the catalog, nothing dropped and nothing invented
		const texts = CATALOG_ORDER.flatMap((section) =>
			section.texts.map((slug) => ({ category: section.category, slug }))
		);
		await expect(catalog.locator('.entry')).toHaveCount(texts.length);
		for (const t of texts) {
			const key = `${t.category}/${t.slug}`;
			await expect(catalog.locator(`.entry[href="/app/pl/${t.category}/${t.slug}"]`)).toContainText(
				LATIN_TITLES.get(key)!
			);
		}
		const references = page.locator('.footer-links');
		await expect(references.locator('.footer-link')).toHaveCount(2);
		await expect(references.locator('.footer-arrow')).toHaveCount(0);
		await expect(references.locator('a[href="/app/pl/grammatica"]')).toContainText(
			'Pojęcia, składnia i wymowa'
		);
		await expect(references.locator('a[href="/app/pl/bibliographia"]')).toContainText(
			'Źródła tekstów i przekładów'
		);
		await expect(page.locator('.working')).toContainText(
			'Wydanie robocze przed przeglądem eksperckim'
		);
		const footerGeometry = await page.locator('.catalog-footer').evaluate((footer) => {
			const frame = footer.getBoundingClientRect();
			const links = [...footer.querySelectorAll('.footer-link')].map((link) =>
				link.getBoundingClientRect()
			);
			return {
				frameLeft: frame.left,
				frameRight: frame.right,
				firstLeft: links[0].left,
				lastRight: links.at(-1)!.right,
				widths: links.map((link) => link.width)
			};
		});
		expect(Math.abs(footerGeometry.firstLeft - footerGeometry.frameLeft)).toBeLessThanOrEqual(1);
		expect(Math.abs(footerGeometry.lastRight - footerGeometry.frameRight)).toBeLessThanOrEqual(1);
		expect(Math.abs(footerGeometry.widths[0] - footerGeometry.widths[1])).toBeLessThanOrEqual(1);
		const prayerTitleSize = await page
			.locator('.catalog .names')
			.first()
			.evaluate((title) => getComputedStyle(title).fontSize);
		for (const link of await references.locator('.footer-link').all()) {
			const typography = await link.evaluate((element) => {
				const title = element.querySelector('.card-title')!;
				const note = element.querySelector('.hung-note')!;
				return {
					titleSize: getComputedStyle(title).fontSize,
					noteAlign: getComputedStyle(note).textAlign
				};
			});
			expect(typography.titleSize).toBe(prayerTitleSize);
			expect(typography.noteAlign).toBe('start');
		}
		await expect(page.locator('.epigraph, .motto')).toHaveCount(0);

		await page.goto('/app/en');
		await expect(page.locator('.footer-links')).toContainText(
			'Grammar Concepts, syntax, and pronunciation'
		);
		await expect(page.locator('.footer-links')).toContainText(
			'Bibliography Sources for texts and translations'
		);
		await expect(page.locator('.working')).toContainText('Working edition awaiting expert review');
	}
);

bareTest('every reading names itself below its Latin title', async ({ page }, testInfo) => {
	const languages = ['pl', 'en'] as const;
	const readings = CATALOG_ORDER.reduce((count, section) => count + section.texts.length, 0);
	// Each language opens a fresh document, followed by one Ordo page.
	const visits = readings * languages.length + 1;
	testInfo.setTimeout(Math.max(testInfo.timeout, 30_000 + visits * 2_000));
	for (const section of CATALOG_ORDER) {
		for (const slug of section.texts) {
			const key = `${section.category}/${slug}`;
			for (const lang of languages) {
				await page.goto(`/app/${lang}/${section.category}/${slug}`);
				await expect(page.locator('header .subtitle')).toHaveText(
					LANGUAGE_TITLES[lang].get(key) ?? LATIN_TITLES.get(key)!
				);
				await expect(page.locator('header .subtitle')).not.toHaveText(section.label[lang]);
			}
		}
	}

	// Ordo movements already carry a useful, more specific structural label.
	await page.goto('/app/pl/ordo/praeparatio');
	await expect(page.locator('header .subtitle')).toHaveText('Modlitwy u stopni ołtarza');
});

test('lemma page shows the headword pronunciation', async ({ page }) => {
	await page.goto('/app/pl/lemma?l=oro');
	await expect(page.locator('.pron')).toContainText('o-ro');
	await expect(page.locator('.pron')).toContainText('/ˈɔ.rɔ/');
});

for (const lang of ['pl', 'en']) {
	test(`pronuntiatio explains the reading convention and links into prayers (${lang})`, async ({
		page
	}) => {
		await page.goto(`/app/${lang}/grammatica/pronuntiatio`);
		await expect(page.locator('h1')).toHaveText(lang === 'pl' ? 'Wymowa' : 'Pronunciation');
		const introduction = page.locator('main > .what');
		await expect(introduction).toHaveCount(2);
		await expect(introduction.first()).toContainText('rz.');
		await expect(introduction.first()).toContainText('pol.');
		await expect(introduction.last()).toContainText('grá-ti-a');
		await expect(introduction.last()).toContainText(
			lang === 'pl' ? 'jedną z tradycyjnych odmian' : 'one traditional pronunciation used in Poland'
		);
		await expect(page.locator('table').first()).toContainText('cælis');
		await page.locator(`a[href="/app/${lang}/orationes/pater-noster?w=w006"]`).click();
		await expect(page.locator('aside .form')).toHaveText('cælis');
	});
}

test('the 404 page speaks both languages, English first @online', async ({ page }) => {
	await page.goto('/404');
	await expect(page.locator('.status')).toHaveText('404');
	const lines = page.locator('.line');
	await expect(lines).toHaveCount(2);
	await expect(lines.first()).toContainText('This page does not exist.');
	await expect(lines.last()).toContainText('Ta strona nie istnieje.');
	await expect(page.locator('a[href="/en"]')).toBeVisible();
	await expect(page.locator('a[href="/pl"]')).toBeVisible();
});

test('pages carry canonical and hreflang alternates without query strings', async ({ page }) => {
	await page.goto('/app/pl/orationes/pater-noster?w=w008');
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		'href',
		'https://docenos.org/app/pl/orationes/pater-noster'
	);
	await expect(page.locator('link[hreflang="en"]')).toHaveAttribute(
		'href',
		'https://docenos.org/app/en/orationes/pater-noster'
	);
	await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute(
		'href',
		'https://docenos.org/app/en/orationes/pater-noster'
	);
	await expect(page.locator('meta[name="description"]')).toHaveAttribute(
		'content',
		/Pater noster — tekst łaciński/
	);
});

test('the catalog closes with a colophon naming the edition', async ({ page }) => {
	// Which copy is this, and the way home — on the book's front page,
	// never in the reading chrome. The version comes from the one source.
	await page.goto('/app/pl');
	const colophon = page.locator('.colophon');
	await expect(colophon).toContainText(`v${pkg.version}`);
	await expect(colophon.locator('a')).toHaveAttribute('href', '/pl');
});

test('the psalm page numbers its verses in the margin', async ({ page }) => {
	// The psalter prints its numbers and so do the witnesses ({118:33});
	// they ride in the speaker mark's column, quiet ink, He = vv. 33-40.
	await page.goto('/app/pl/psalmi/118-he');
	const nums = page.locator('.verse .mark');
	await expect(nums).toHaveCount(8);
	await expect(nums.first()).toHaveText('33');
	await expect(nums.last()).toHaveText('40');
});

test('a verse number cites its verse, and the citation is a place', async ({ page }) => {
	await page.goto('/app/pl/psalmi/118-he');
	// tapping the number writes ?v=; tapping again clears it
	await page.locator('#v34 .mark').click();
	await expect(page).toHaveURL(/\?v=34$/);
	await expect(page.locator('#v34 .mark')).toHaveAttribute('aria-pressed', 'true');
	await page.locator('#v34 .mark').click();
	await expect(page).not.toHaveURL(/v=/);
	// and arriving BY the citation opens on the verse it names
	await page.goto('/app/pl/psalmi/118-he?v=40');
	await expect(page.locator('#v40')).toBeInViewport();
	await expect(page.locator('#v40 .mark')).toHaveAttribute('aria-pressed', 'true');
});

test('the sitemap lists both languages of every surface @online', async ({ request }) => {
	const res = await request.get('/sitemap.xml');
	expect(res.status()).toBe(200);
	const xml = await res.text();
	// two families of surface: the landing pages at the origin root, and the
	// book under /app
	expect(xml).toContain('<loc>https://docenos.org/pl</loc>');
	expect(xml).toContain('<loc>https://docenos.org/en/privacy</loc>');
	expect(xml).toContain('<loc>https://docenos.org/app/pl/orationes/pater-noster</loc>');
	expect(xml).toContain('<loc>https://docenos.org/app/pl/orationes/angelus-domini</loc>');
	expect(xml).toContain('<loc>https://docenos.org/app/en/orationes/sub-tuum-praesidium</loc>');
	expect(xml).toContain('<loc>https://docenos.org/app/en/lemma</loc>');
	expect(xml).toContain('<loc>https://docenos.org/app/en/formularium/dominica-i-adventus</loc>');
	expect(xml).toContain('<loc>https://docenos.org/app/en/grammatica/pronuntiatio</loc>');
	expect(xml).toContain('<loc>https://docenos.org/app/pl/bibliographia</loc>');
	expect(xml).not.toContain('/404');
});

test('the audited bibliography groups sources by role and loads exact uses on disclosure', async ({
	page
}) => {
	await page.goto('/app/pl/bibliographia');
	await expect(page.locator('h1')).toHaveText('Bibliografia');
	await expect(page.locator('.source-section h2')).toHaveText([
		'Łacińskie świadectwa tekstu',
		'Źródła przekładów',
		'Dokumenty urzędowe i historia liturgii',
		'Pismo Święte, język i opracowania'
	]);
	const firstHeading = await page.locator('.source-section h2').first().boundingBox();
	const firstNote = await page.locator('.source-section > header p').first().boundingBox();
	expect(firstHeading).not.toBeNull();
	expect(firstNote).not.toBeNull();
	expect(firstNote!.y - (firstHeading!.y + firstHeading!.height)).toBeGreaterThanOrEqual(10);
	const sources = page.locator('.source details');
	expect(await sources.count()).toBeGreaterThan(0);
	await expect(page.locator('.source details[open]')).toHaveCount(0);
	await expect(page.locator('main')).not.toContainText('Powściągliwość i Praca');
	await expect(
		page
			.locator('section[aria-labelledby="section-official_documents_and_liturgical_history"] cite')
			.filter({ hasText: 'Instructio de musica sacra et sacra liturgia' })
	).toHaveCount(1);

	const breviary = page
		.locator('.source-section')
		.filter({ has: page.getByRole('heading', { name: 'Łacińskie świadectwa tekstu' }) })
		.locator('details', {
			hasText: 'Breviarium Romanum ex decreto SS. Concilii Tridentini restitutum'
		});
	await expect(breviary.locator('.source-body')).not.toBeVisible();
	await breviary.locator('summary').click();
	await expect(breviary).toHaveAttribute('open', '');
	await expect(breviary.locator('.evidence-group').first()).toBeVisible();
	await expect(breviary.locator('.source-body')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
	await expect(breviary.locator('.evidence-group').first()).toHaveCSS(
		'background-color',
		'rgba(0, 0, 0, 0)'
	);
	await expect(breviary).toContainText('świadectwo tekstu łacińskiego');
	await expect(breviary).not.toContainText('zatwierdzonym wydaniu');
	await expect(
		breviary.getByRole('link', { name: 'Magnificat (Pieśń Maryi)' }).first()
	).toHaveAttribute('href', /orationes\/magnificat/);

	const compendium = page
		.locator('.source-section')
		.filter({ has: page.getByRole('heading', { name: 'Łacińskie świadectwa tekstu' }) })
		.locator('details', { hasText: 'Compendium of the Catechism of the Catholic Church' });
	await compendium.locator('summary').click();
	await expect(compendium).toContainText('świadectwo tekstu łacińskiego');
	await expect(compendium).not.toContainText('wydaniu urzędowym');

	await expect(page.locator('details', { hasText: 'Gazeta Kościelna' })).toHaveCount(0);
	const resolution = page
		.locator('.source-section', {
			has: page.getByRole('heading', { name: 'Źródła przekładów' })
		})
		.locator('details', { hasText: 'Uchwała nr 28/386/2020' });
	await resolution.locator('summary').click();
	const invocation = resolution.locator('.evidence-group', { hasText: 'Królowo Polski' });
	await expect(invocation.locator('.role')).toHaveText('przekład do porównania');
	await expect(invocation.locator('a.locator')).toHaveAttribute(
		'href',
		/Akta_KEP_2020[.]pdf#page=107$/
	);
	await expect(invocation.locator('.uses a')).toHaveAttribute(
		'href',
		/litaniae\/lauretanae\?s=s122$/
	);

	await page.goto('/app/en/bibliographia');
	await expect(page.locator('h1')).toHaveText('Bibliography');
	await expect(page.locator('.latin-name')).toHaveCount(0);
	await expect(page.locator('.source-section h2')).toHaveText([
		'Latin textual witnesses',
		'Sources for the translations',
		'Official documents and liturgical history',
		'Scripture, language, and scholarship'
	]);
	await expect(page.locator('.source details[open]')).toHaveCount(0);
	const englishMissal = page
		.locator('section[aria-labelledby="section-wording_witnesses"] details')
		.filter({ has: page.getByText('The Missal for the Use of the Laity', { exact: true }) });
	await englishMissal.locator('summary').click();
	await expect(
		englishMissal.getByText('basis for the translation', { exact: true }).first()
	).toBeVisible();
	await expect(
		englishMissal.getByText('translation for comparison', { exact: true }).first()
	).toBeVisible();
});

for (const lang of ['pl', 'en'] as const) {
	test(`bibliography word evidence opens the contextual note in ${lang}`, async ({ page }) => {
		await page.goto(`/app/${lang}/bibliographia`);
		const source = page.locator('.source details', { hasText: 'Catechismus Catholicae Ecclesiae' });
		await source.locator('summary').click();
		await expect(source).toContainText('2851, 2854');
		await expect(source).toContainText(lang === 'pl' ? 'objaśnienie słowa' : 'word note');
		const link = source.locator('a[href*="orationes/pater-noster"][href*="w=w049"]');
		await expect(link).toHaveCount(1);
		await link.click();
		const context = page.locator('.context-layer');
		await expect(context).toContainText(/(?:KKK|CCC) 2851/);
		await expect(context).toContainText(/(?:KKK|CCC) 2854/);
		await expect(context.locator('.note')).toContainText('malum');
		await expect(context.locator('.note')).toContainText('malus');
		await expect(context).not.toContainText(/Wydanie analizuje|Ta edycja|This edition/);
	});
}

test('bibliography details show a reserved loader while their evidence is fetched @online', async ({
	page
}) => {
	await page.goto('/app/pl/bibliographia');
	let release!: () => void;
	const held = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/_app/immutable/corpus/corpus-texts*.js', async (route) => {
		await held;
		await route.continue();
	});
	const source = page
		.locator('details', {
			hasText: 'Breviarium Romanum ex decreto SS. Concilii Tridentini restitutum'
		})
		.first();
	await source.locator('summary').click();
	const body = source.locator('.source-body');
	await expect(body).toHaveAttribute('aria-busy', 'true');
	await expect(body.locator('[data-content-loader="source"]')).toBeVisible();
	await expect(source.getByRole('status')).toHaveText('Wczytywanie odwołań do źródła…');

	release();
	await expect(source.locator('.evidence-group').first()).toBeVisible();
	await expect(body).toHaveAttribute('aria-busy', 'false');
});

test('the edition page explains the sources and carries the working label', async ({ page }) => {
	await page.goto('/app/pl/editio');
	await expect(page.locator('h1')).toHaveText('O\u00a0wydaniu');
	await expect(page.locator('.latin-name')).toHaveCount(0);
	await expect(page.locator('.what a[href*="whitakers-words"]')).toHaveAttribute(
		'target',
		'_blank'
	);
	await expect(page.locator('main')).toContainText('wydaniem roboczym');
	// the landing's quiet label links here; reading pages no longer carry it
	await page.goto('/app/pl');
	await page.locator('.working a').click();
	await expect(page).toHaveURL(atRoute('/app/pl/editio'));
	await page.goto('/app/pl/ordinarium/credo');
	await expect(page.locator('.subtitle')).not.toContainText('robocze');
});

test('the provenance sources are clickable', async ({ page }) => {
	await page.goto('/app/pl/orationes/pater-noster?w=w001');
	const meta = page.locator('aside .meta');
	await expect(meta.locator('a[href="/app/pl/editio"]')).toHaveText('opracowanie');
	await expect(meta.locator('a[href*="whitakers-words"]')).toHaveAttribute('target', '_blank');
	await expect(meta.locator('a[href*="collatinus"]')).toHaveAttribute('rel', /noopener/);
});

test('no title outgrows the narrowest phone, at any print size', async ({ page }) => {
	// The knob scales the root, so a heading grows with the reader's choice
	// while the screen does not. At the largest print `Missa Catechumenórum`
	// was one 421px word in a 253px measure and took the page 135px sideways
	// with it — 43 of 205 surfaces did the same, and it is the large-print
	// reader who meets them, which is the reader the setting is for.
	await page.setViewportSize({ width: 320, height: 800 });
	await page.goto(`/app/en`);
	await settled(page);
	await page.evaluate(() => localStorage.setItem('docenos-reading', 'largest'));
	// Keep the surface under test fixed. If today has a resolved formulary,
	// the movement also contains that day's complete interlinear Proper; its
	// word geometry is unrelated to whether these three headings fit.
	const withoutProper = '?dies=2026-09-12';
	// the longest title in the book, and the two other surfaces that carry a
	// heading of a different kind
	for (const path of [
		`/app/en/ordo/catechumenorum${withoutProper}`,
		`/app/pl/ordo/catechumenorum${withoutProper}`,
		`/app/en/ordo${withoutProper}`
	]) {
		await page.goto(path);
		const measured = await page.evaluate(() => {
			const de = document.documentElement;
			const h = document.querySelector('h1')!;
			return { sideways: de.scrollWidth - de.clientWidth, over: h.scrollWidth - h.clientWidth };
		});
		expect(measured.over, `${path}: the title itself`).toBeLessThanOrEqual(0);
		expect(measured.sideways, `${path}: the page`).toBe(0);
	}
});
