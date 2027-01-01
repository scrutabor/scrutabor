// The installable, offline shell: a missal has to open in a basement
// chapel with no signal. The worker's scope is /app/ — the book and
// nothing else — so the landing pages can change without ever touching
// the reader's offline copy.
import { readdirSync } from 'node:fs';
import { expect, test } from './fixtures';

test('a first web visit installs the shell, not the book @online', async ({ page }) => {
	await page.addInitScript(() => {
		const key = 'scrutabor-test-document-loads';
		sessionStorage.setItem(key, String(Number(sessionStorage.getItem(key) ?? '0') + 1));
	});
	await page.goto('/app/en');
	const scope = await page.evaluate(() =>
		navigator.serviceWorker.ready.then((r) => new URL(r.scope).pathname)
	);
	// the scope IS the boundary: the worker may never control the landing
	expect(scope).toBe('/app/');

	const cached = await page.evaluate(async () => {
		const cache = await caches.open((await caches.keys())[0]);
		return (await cache.keys()).map((r) => new URL(r.url).pathname);
	});
	// the way in is there…
	for (const path of ['/app/', '/app/en', '/app/pl', '/app/en/ordo', '/app/en/editio']) {
		expect(cached, path).toContain(path);
	}
	// …and the book is not: someone who opened one page has not asked for a
	// missal. Those pages are kept as they are opened, and the installed app
	// fetches the rest (decisions #27).
	expect(cached).not.toContain('/app/en/ordinarium/credo');
	expect(cached.filter((p) => p.endsWith('/lemma'))).toEqual([]);
	// nor is the landing, which lives outside the worker's world entirely
	expect(cached.filter((p) => /^\/(pl|en)(\/|$)|^\/$/.test(p))).toEqual([]);
	expect(cached.length).toBeLessThan(120);

	await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
	expect(await page.evaluate(() => sessionStorage.getItem('scrutabor-test-document-loads'))).toBe(
		'1'
	);
	await expect(page.locator('.update-notice')).toHaveCount(0);
});

test('a page the reader opens is kept for them @online', async ({ page, context }) => {
	await page.goto('/app/en');
	await page.evaluate(() => navigator.serviceWorker.ready);
	await page.reload();
	await page.waitForFunction(() => !!navigator.serviceWorker.controller);

	await page.goto('/app/en/ordinarium/credo');
	await expect(page.locator('h1')).toHaveText('Credo');

	await context.setOffline(true);
	await page.goto('/app/en/ordinarium/credo');
	await expect(page.locator('h1')).toHaveText('Credo');
	// and its words still answer, because the page carries its own data
	await page.locator('#w001').click();
	await expect(page.locator('aside .form')).toHaveText('Credo');
	await context.setOffline(false);
});

for (const lang of ['pl', 'en'] as const) {
	test(`an uncached page explains the offline return to the shelf in ${lang} @online`, async ({
		page,
		context
	}) => {
		await page.goto(`/app/${lang}`);
		await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
		await expect(page.locator('.offline-fallback')).toHaveCount(0);

		await context.setOffline(true);
		await page.goto(`/app/${lang}/ordinarium/credo`);
		await expect(page.locator('.catalog-hero .flow-title')).toHaveText('Ordo Missæ');
		await expect(page.locator('.offline-fallback')).toHaveText(
			lang === 'pl'
				? 'Ta strona jest niedostępna w zapisanej kopii. Odśwież ją po odzyskaniu połączenia.'
				: 'This page is unavailable in the saved copy. Reload after reconnecting.'
		);
		await expect(page).toHaveURL(new RegExp(`/app/${lang}/ordinarium/credo$`));

		await context.setOffline(false);
		await page.reload();
		await expect(page.locator('h1')).toHaveText('Credo');
		await expect(page.locator('.offline-fallback')).toHaveCount(0);
	});
}

test('an installed app fetches the whole book @online', async ({ page, context }) => {
	test.setTimeout(120_000);
	await page.addInitScript(() => localStorage.setItem('scrutabor-role', 'sacerdos'));
	await page.goto('/app/en');
	await page.evaluate(() => navigator.serviceWorker.ready);

	const has = (path: string) =>
		page.evaluate(async (p) => {
			const cache = await caches.open((await caches.keys())[0]);
			return !!(await cache.match(p, { ignoreSearch: true }));
		}, path);

	expect(await has('/app/en/ordinarium/credo'), 'the book before the signal').toBe(false);

	// the browser reports an install to the PAGE; the page forwards it
	await page.evaluate(() =>
		navigator.serviceWorker.ready.then((r) => r.active?.postMessage('cache-the-book'))
	);

	// the worker fetches in small batches so it does not compete with the
	// reader, so wait for the pages themselves rather than for a count
	for (const path of ['/app/en/ordinarium/credo', '/app/pl/ordo/canon', '/app/pl/lemma']) {
		await expect.poll(() => has(path), { timeout: 90_000, intervals: [1000] }).toBe(true);
	}

	// The framework still lists the route sidecars it prerendered, and this
	// preview server still answers them; the static host does not, and the
	// build prunes them. A book that names them can never be complete, so
	// the worker must not ask for them here either (tests/static-host.spec.ts
	// proves the rest against the deployed tree).
	expect(await has('/app/en/ordinarium/credo/__data.json'), 'a pruned sidecar was fetched').toBe(
		false
	);

	// everything fetched, still nothing from outside the book. Do not ask
	// Chromium to materialise every Request in the complete cache here: once
	// the missal grew past a few thousand entries, Cache.keys() crossed the
	// browser process's message-size limit. Probe the landing tree itself.
	const outside = [
		'/',
		'/en',
		'/en/privacy',
		'/en/support',
		'/pl',
		'/pl/privacy',
		'/pl/support',
		'/sitemap.xml'
	];
	const strays = await page.evaluate(async (paths) => {
		const cache = await caches.open((await caches.keys())[0]);
		const matches = await Promise.all(
			paths.map(async (path) => ((await cache.match(path, { ignoreSearch: true })) ? path : null))
		);
		return matches.filter((path): path is string => path !== null);
	}, outside);
	expect(strays).toEqual([]);

	// The whole-book promise includes text packs that this reader has NEVER opened.
	const packs = ['pl', 'en'].flatMap((lang) => [
		`/artifacts/canon/${lang}.json`,
		...readdirSync(`build/artifacts/proprium/${lang}`).map(
			(name) => `/artifacts/proprium/${lang}/${name}`
		)
	]);
	await expect
		.poll(async () => (await Promise.all(packs.map(has))).every(Boolean), { timeout: 90_000 })
		.toBe(true);
	await context.setOffline(true);
	for (const lang of ['pl', 'en']) {
		await page.goto(`/app/${lang}/ordo/canon?dies=2026-04-02`);
		for (const slug of ['communicantes', 'hanc-igitur', 'qui-pridie']) {
			await expect(page.locator(`[id="${slug}-in-cena-domini.w001"]`)).toHaveCount(1);
			await expect(page.locator(`[id="${slug}.w001"]`)).toHaveCount(0);
		}
		await page.goto(`/app/${lang}/ordo/canon?dies=2026-12-25&missa=nativitas-domini-in-nocte`);
		await expect(
			page.locator('[id="communicantes-in-nativitate-domini-in-nocte.w001"]')
		).toHaveCount(1);
	}
	await context.setOffline(false);
});

test('the app declares itself installable @online', async ({ page }) => {
	await page.goto('/app/en');
	await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
		'href',
		'/manifest.webmanifest'
	);

	const manifest = await page.request.get('/manifest.webmanifest');
	expect(manifest.ok()).toBe(true);
	const m = await manifest.json();
	expect(m.name).toBe('Scrutabor');
	// start_url sits INSIDE scope (a prefix match — /app would not), so an
	// installed app's first document is one the worker can serve offline
	expect(m.start_url).toBe('/app/');
	expect(m.scope).toBe('/app/');
	expect(m.display).toBe('standalone');
	// Chromium's install criteria: a 192px icon, plus a maskable one so
	// launchers do not clip the mark.
	expect(m.icons.some((i: { sizes: string }) => i.sizes === '192x192')).toBe(true);
	expect(m.icons.some((i: { purpose: string }) => i.purpose === 'maskable')).toBe(true);
	for (const icon of m.icons) {
		const res = await page.request.get(icon.src);
		expect(res.ok(), icon.src).toBe(true);
	}
});

test('the landing is a plain web page: no manifest, no worker @online', async ({ page }) => {
	await page.goto('/en');
	await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
	// give a would-be registration the time it does not deserve
	const registrations = await page.evaluate(() =>
		navigator.serviceWorker.getRegistrations().then((r) => r.length)
	);
	expect(registrations).toBe(0);
});

test('the status bar colour follows the chosen theme @online', async ({ page }) => {
	await page.goto('/app/en');
	const meta = page.locator('meta[name="theme-color"]');
	await expect(meta).toHaveAttribute('content', '#ffffff');
	await page.locator('.preferences-button').click();
	await page.getByRole('button', { name: 'Dark', exact: true }).click();
	await expect(meta).toHaveAttribute('content', '#1b1b1d');
	// the choice survives a reload, resolved before first paint
	await page.reload();
	await expect(meta).toHaveAttribute('content', '#1b1b1d');
});

test('a mangled hash boots the copy to its 404, not to a blank @folder', async ({ page }) => {
	// %-garbage in the hash used to throw URIError inside the route matcher
	// before boot completed: zero characters, zero controls, no way back but
	// the address bar. A hash that names nothing is a 404, not a crash.
	await page.goto('/app/pl/formularium/%');
	await expect(page.locator('.errorpage .status')).toHaveText('404');
	// the boundary reads the language by segment, in the hash as on the site
	await expect(page.locator('.errorpage .line')).toContainText('Ta strona nie istnieje.');
});

test('a hash mangled after boot lands on the 404 too @folder', async ({ page }) => {
	await page.goto('/app/pl/ordinarium/pater-noster');
	await expect(page.locator('body')).toContainText('Pater noster');
	await page.evaluate(() => {
		location.hash = '#/pl/formularium/%E0%A4%A';
	});
	await expect(page.locator('.errorpage .status')).toHaveText('404');
});

test('an unknown complete formulary lands on the 404 @folder', async ({ page }) => {
	await page.goto('/app/pl/formularium/no-such-formulary');
	await expect(page.locator('.errorpage .status')).toHaveText('404');
	await expect(page.locator('.errorpage .line')).toContainText('Ta strona nie istnieje.');
});

test('walking the book after a dwell does not drag old positions along @folder', async ({
	page
}) => {
	// The copy is ONE document, so anything a page registers globally
	// outlives it. The ribbon's afterNavigate callback did: every text ever
	// opened left a live listener whose scrollTo replayed on each later
	// navigation, clamped to the new page's height — dwell once below the
	// fold and every prayer after it opened at its bottom. The fixture's
	// goto resets the document (about:blank first), so only IN-DOCUMENT
	// clicks — the way a reader actually walks the folder — can see this.
	await page.goto('/app/pl/ordinarium/credo');
	await expect
		.poll(
			async () => {
				await page.evaluate(() => {
					window.scrollTo(0, 0);
					window.scrollTo(0, 600);
				});
				return page.evaluate(() => localStorage.getItem('scrutabor-pos:ordinarium/credo'));
			},
			{ intervals: [1400, 1400, 1400, 1400], timeout: 15000 }
		)
		.not.toBeNull();

	// Two in-document navigations, each to a DIFFERENT text: through the
	// book's own home, exactly as a reader browses.
	for (const slug of ['sanctus', 'agnus-dei']) {
		await page.getByRole('link', { name: 'strona główna modlitewnika' }).click();
		await page.getByRole('radio', { name: 'Msza', exact: true }).click();
		await page.locator(`a[href="/app/pl/ordinarium/${slug}"]`).click();
		await expect(page.locator('.page.reading h1')).toBeVisible();
		// A followed link opens the new page at its top; the Credo's stale
		// scroll must not land it hundreds of pixels down.
		await page.waitForTimeout(250);
		expect(await page.evaluate(() => window.scrollY), slug).toBeLessThan(10);
	}
});
