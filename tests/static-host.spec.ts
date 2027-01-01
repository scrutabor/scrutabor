// The deployed tree, served as the static host serves it — nothing but the
// files under build/ and the host's own four rules (scripts/static-host.ts).
//
// Every other hosted scenario runs against SvelteKit's preview, which still
// answers from .svelte-kit/output: the route sidecars the build prunes exist
// there, and a page the build never emitted still reaches the server
// runtime. Two release-blocking defects hid behind exactly that difference,
// so what happens between the reader and the static host is proven here.
import { bare, expect, settled, test } from './fixtures';

const PATER = '/app/pl/orationes/pater-noster';

for (const language of ['pl', 'en']) {
	for (const [selector, count] of [
		['s01', 1],
		['s03-s01', 3]
	] as const) {
		for (const withWord of [false, true]) {
			test(`redirected ${language} Proper citation ${selector}, word=${withWord} survives hydration @static-host`, async ({
				page
			}) => {
				const slug = 'dominica-i-adventus-introitus';
				await page.goto(
					`/app/${language}/proprium/${slug}?s=${selector}${withWord ? '&w=w005' : ''}`
				);
				await expect(page.locator('.segment-selected')).toHaveCount(count);
				await expect(page.locator(`#${slug}-s01`)).toHaveClass(/segment-selected/);
				expect(new URL(page.url()).searchParams.get('s')).toBe(
					`${slug}.${count === 1 ? 's01' : 's01-s03'}`
				);
				if (withWord) {
					await expect(page.locator('aside .form')).toBeVisible();
					expect(new URL(page.url()).searchParams.get('w')).toBe(`${slug}.w005`);
				}
				await page.reload();
				await settled(page);
				await expect(page.locator('.segment-selected')).toHaveCount(count);
			});
		}
	}
}

test('the host answers a pruned route sidecar with its 404 page @static-host', async ({
	request
}) => {
	const sidecar = await request.get(`${PATER}/__data.json`);
	expect(sidecar.status()).toBe(404);
	const page = await request.get(PATER);
	expect(page.status()).toBe(200);
});

test('the host withholds its configuration files @static-host', async ({ request }) => {
	// Pages reads _headers and _redirects and then serves neither. A worker
	// whose shell named them could not install at all — the v0.10.0 worker
	// never did on the live site — so the host must answer as Pages does.
	for (const path of ['/_headers', '/_redirects']) {
		expect((await request.get(path)).status(), path).toBe(404);
	}
});

// The shell must be precachable in full: one path the host withholds and
// `cache.addAll` rejects, the install fails, and the worker is discarded
// before it controls a page. `ready` resolves only for an active worker.
test('the worker installs and takes control on the static host @static-host', async ({ page }) => {
	await page.goto('/app/en');
	const state = await page.evaluate(async () => {
		const registration = await navigator.serviceWorker.ready;
		return { active: !!registration.active, scope: new URL(registration.scope).pathname };
	});
	expect(state).toEqual({ active: true, scope: '/app/' });
	await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
});

// A tap pushes a shallow `?w=` entry. Reloading that address — or having a
// phone restore a discarded tab — starts a document that has not navigated
// yet, so the framework treats the Back press across that entry as a real
// navigation. It must not need anything the host does not serve: the page
// stays, the panel closes, and no route data is requested.
for (const [surface, path, word] of [
	['a prayer', PATER, '#w008'],
	['a complete formulary', '/app/pl/formularium/dominica-i-adventus', '.proper-part button.word'],
	['an Ordo movement', '/app/pl/ordo/catechumenorum?dies=2026-11-29', '#credo\\.w103']
] as const) {
	test(`Back after a reload keeps ${surface} on the page @static-host`, async ({ page }) => {
		const routeData: string[] = [];
		page.on('request', (sent) => {
			const url = new URL(sent.url());
			if (url.pathname.endsWith('/__data.json')) routeData.push(url.pathname);
		});
		await page.goto(path);
		const title = await page.locator('h1').first().innerText();
		await page.locator(word).first().click();
		await expect(page).toHaveURL(/[?&]w=/);
		await expect(page.locator('aside .form')).toBeVisible();

		await page.reload();
		await settled(page);
		await expect(page.locator('aside .form')).toBeVisible();

		await page.goBack();
		await expect(page.locator('h1').first()).toHaveText(title);
		await expect(page.locator('.errorpage')).toHaveCount(0);
		await expect(page.locator('aside')).toHaveCount(0);
		await expect(page).not.toHaveURL(/[?&]w=/);

		await page.goForward();
		await expect(page.locator('h1').first()).toHaveText(title);
		await expect(page.locator('.errorpage')).toHaveCount(0);
		await expect(page.locator('aside .form')).toBeVisible();

		expect(routeData, 'history traversal asked the host for route data').toEqual([]);
	});
}

const workerReady = (page: import('@playwright/test').Page) =>
	page.evaluate(() => navigator.serviceWorker.ready.then(() => true));

const tell = (page: import('@playwright/test').Page, message: string) =>
	page.evaluate(
		(text) => navigator.serviceWorker.ready.then((r) => r.active?.postMessage(text)),
		message
	);

/** The current edition's cache: the worker's own, never a planted one. */
const current = async (page: import('@playwright/test').Page) =>
	page.evaluate(async () => {
		const names = (await caches.keys()).filter(
			(name) => name.startsWith('scrutabor-') && !name.endsWith('-superseded')
		);
		return names[0] ?? null;
	});

const cached = (page: import('@playwright/test').Page, path: string) =>
	page.evaluate(async (target) => {
		const names = (await caches.keys()).filter(
			(name) => name.startsWith('scrutabor-') && !name.endsWith('-superseded')
		);
		const cache = await caches.open(names[0]);
		return !!(await cache.match(target, { ignoreSearch: true }));
	}, path);

/** A cache the previous edition left behind, holding what a reader opened. */
const plantSuperseded = (page: import('@playwright/test').Page, paths: string[]) =>
	page.evaluate(async (held) => {
		const cache = await caches.open('scrutabor-previous-superseded');
		for (const path of held) {
			await cache.put(
				path,
				new Response('previous edition', { headers: { 'content-type': 'text/html' } })
			);
		}
	}, paths);

const supersededCaches = (page: import('@playwright/test').Page) =>
	page.evaluate(async () => (await caches.keys()).filter((name) => name.endsWith('-superseded')));

// The previous edition's worker cached the route sidecars its client router
// fetched, and its whole-book list named every one of them. A migration that
// still counted them could never finish: the host answers 404, the entry is
// never cached, and the superseded book is kept — and refetched — forever.
test('an installed book completes without route sidecars and retires the previous cache @static-host', async ({
	page
}) => {
	test.setTimeout(240_000);
	await page.goto('/app/en');
	await workerReady(page);
	await plantSuperseded(page, [
		'/app/en/ordinarium/credo',
		'/app/en/ordinarium/credo/__data.json',
		'/app/en/formularium/dominica-i-adventus/__data.json'
	]);

	await tell(page, 'cache-the-book');
	for (const path of [
		'/app/en/ordinarium/credo',
		'/app/pl/lemma',
		'/artifacts/proprium/pl/pack-01.json'
	]) {
		await expect.poll(() => cached(page, path), { timeout: 180_000, intervals: [1000] }).toBe(true);
	}
	expect(await cached(page, '/app/en/ordinarium/credo/__data.json')).toBe(false);
	expect(await cached(page, '/app/en/formularium/dominica-i-adventus/__data.json')).toBe(false);

	// The migration behind the install signal already retires the previous
	// edition's cache once the new book is complete; a later wake finds
	// nothing left to do. Either way, no superseded cache may remain.
	await tell(page, 'settle-caches');
	await expect
		.poll(() => supersededCaches(page), { timeout: 120_000, intervals: [1000] })
		.toEqual([]);
	expect(await current(page)).not.toBeNull();
});

test('a returning reader who held a sidecar still migrates to one cache @static-host', async ({
	page
}) => {
	await page.goto('/app/en');
	await workerReady(page);
	await plantSuperseded(page, [
		'/app/pl/orationes/pater-noster',
		'/app/pl/orationes/pater-noster/__data.json'
	]);
	await tell(page, 'settle-caches');
	await expect
		.poll(() => cached(page, '/app/pl/orationes/pater-noster'), {
			timeout: 60_000,
			intervals: [500]
		})
		.toBe(true);
	await expect
		.poll(() => supersededCaches(page), { timeout: 60_000, intervals: [500] })
		.toEqual([]);
	expect(await cached(page, '/app/pl/orationes/pater-noster/__data.json')).toBe(false);
});

// Addresses the previous edition published — every dictionary entry had its
// own page and every Proper text stood alone — keep answering.
test('the previous edition’s dictionary and Proper addresses redirect @static-host', async ({
	request
}) => {
	const lemma = await request.get('/app/pl/lemma/oro', { maxRedirects: 0 });
	expect(lemma.status()).toBe(301);
	expect(lemma.headers()['location']).toBe('/app/pl/lemma?l=oro');

	const english = await request.get('/app/en/lemma/plenus', { maxRedirects: 0 });
	expect(english.headers()['location']).toBe('/app/en/lemma?l=plenus');

	const proper = await request.get('/app/pl/proprium/dominica-i-adventus-introitus', {
		maxRedirects: 0
	});
	expect(proper.status()).toBe(301);
	expect(proper.headers()['location']).toBe(
		'/app/pl/formularium/dominica-i-adventus#text-proprium-dominica-i-adventus-introitus'
	);
});

for (const width of [390, 1024]) {
	test(
		`closing the reader menu opens static documents at ${width}px @static-host`,
		{ tag: '@reader' },
		async ({ page }) => {
			await page.setViewportSize({ width, height: 840 });
			const requests: string[] = [];
			page.on('request', (request) => {
				const path = new URL(request.url()).pathname;
				if (request.isNavigationRequest() || path.endsWith('/__data.json')) requests.push(path);
			});
			await page.goto('/app/en');
			const date = await page.locator('.mass-date time').getAttribute('datetime');
			const menu = page.locator('dialog[open]');
			const phone = width === 390;
			if (phone) await page.locator('.mobile-menu').click();
			await page
				.locator(phone ? 'dialog .sections button' : '.rail-items button')
				.nth(1)
				.click();
			await menu.locator('a.mass-entry.ordo').click();
			await expect(page.locator('a.movement')).toHaveCount(6);
			expect(new URL(page.url()).searchParams.get('dies')).toBe(date);
			await settled(page);

			if (phone) await page.locator('.mobile-menu').click();
			await page
				.locator(phone ? 'dialog .sections button' : '.rail-items button')
				.first()
				.click();
			await menu.locator('a[href$="/ave-maria"]').click();
			await expect(page.locator('.book-top .save')).toBeVisible();
			await settled(page);
			if (phone) await page.locator('.mobile-menu').click();
			await page.locator(phone ? 'dialog .search-trigger' : '.book-rail .search-trigger').click();
			await expect(page.getByRole('searchbox')).toBeVisible();
			expect(requests).toEqual([
				'/app/en',
				'/app/en/ordo',
				'/app/en/orationes/ave-maria',
				'/app/en/search'
			]);
		}
	);
}

test.describe('waiting for the next document', () => {
	test.use({ serviceWorkers: 'block' });

	const prayer = '/app/en/orationes/ave-maria';
	for (const [name, from, trigger, choice, to] of [
		['prayer', '/app/en', '.mobile-menu', 'dialog a[href$="/ave-maria"]', prayer],
		[
			'desktop panel',
			'/app/en',
			'.rail-items button:first-child',
			'dialog a[href$="/ave-maria"]',
			prayer
		],
		['search', prayer, '.mobile-menu', 'dialog .search-trigger', '/app/en/search'],
		['language', prayer, '.menu button', '.menu-row[lang="pl"]', '/app/pl/orationes/ave-maria'],
		['calendar', '/app/en', '.mass-date', '.day-dialog .primary', '/app/en/ordo'],
		[
			'Mass movement',
			'/app/en/ordo/canon?dies=2026-12-20',
			'.order-button',
			'.order-sections a[href*="/catechumenorum"]',
			'/app/en/ordo/catechumenorum'
		]
	]) {
		test(
			`${name} stays visible during navigation @static-host`,
			{ tag: '@reader' },
			async ({ page }) => {
				await page.setViewportSize({ width: name === 'desktop panel' ? 1024 : 390, height: 844 });
				// Register before the app's own pagehide cleanup for Back. This
				// catches premature dismissal even on a fast local connection.
				await page.addInitScript((selector) => {
					window.addEventListener(
						'pagehide',
						() => {
							const item = document.querySelector(selector);
							sessionStorage.setItem('menu-at-departure', String(!!item?.getClientRects().length));
						},
						{ capture: true, once: true }
					);
				}, choice);
				await page.goto(from);
				await page.locator(trigger).click();
				const requests: string[] = [];
				page.on('request', (request) => {
					const path = new URL(request.url()).pathname;
					if (request.isNavigationRequest() || path.endsWith('/__data.json')) requests.push(path);
				});
				await page.locator(choice).click();
				await expect(page).toHaveURL((url) => url.pathname === to);
				expect(requests).toEqual([to]);
				expect(await page.evaluate(() => sessionStorage.getItem('menu-at-departure'))).toBe('true');
				await settled(page);
				await expect(page.locator('main')).toBeVisible();
				if (name === 'Mass movement')
					expect(new URL(page.url()).searchParams.get('dies')).toBe('2026-12-20');
				await page.goBack();
				await settled(page);
				await expect(page.locator(trigger)).toBeVisible();
				await expect(page.locator(choice)).toBeHidden();
			}
		);
	}
});

// Native disclosures already work in the prerendered document. Complete
// the toggle before releasing the scripts so hydration cannot catch it.
bare.describe('early bibliography selection', () => {
	bare.use({ serviceWorkers: 'block' });
	for (const lang of ['en', 'pl']) {
		bare(
			`${lang} loads citations opened before startup @static-host`,
			{ tag: '@reader' },
			async ({ page }) => {
				await page.setViewportSize({ width: 390, height: 844 });
				let release!: () => void;
				const scripts = new Promise<void>((resolve) => (release = resolve));
				await page.route('**/_app/immutable/**/*.js', async (route) => {
					await scripts;
					await route.fallback();
				});
				const entries = page.locator('.source details');
				try {
					await page.goto(`/app/${lang}/bibliographia`, { waitUntil: 'domcontentloaded' });
					for (const index of [0, 1, 1]) {
						await entries.nth(index).evaluate(
							(node) =>
								new Promise<void>((resolve) => {
									node.addEventListener('toggle', () => resolve(), { once: true });
									node.querySelector('summary')!.click();
								})
						);
					}
					await expect(page.locator('html')).not.toHaveAttribute('data-hydrated', 'true');
				} finally {
					release();
				}
				await settled(page);
				await expect(entries.first().locator('.evidence-group').first()).toBeVisible();
				await expect(entries.nth(1).locator('.source-body')).toBeEmpty();
				await entries.nth(1).locator('summary').click();
				await expect(entries.nth(1).locator('.evidence-group').first()).toBeVisible();
			}
		);
	}
});
