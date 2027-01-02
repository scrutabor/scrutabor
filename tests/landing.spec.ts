// The landing: the site's front door, and the acquisition surface the
// app stores will point at. It exists only on the served site — the
// downloaded folder is the book alone — so the whole file is @online.
// Its axe sweep lives with the others in a11y.spec.
import pkg from '../package.json' with { type: 'json' };
import type { Locator } from '@playwright/test';
import { atRoute, expect, setHelp, test } from './fixtures';

async function analysisTree(locator: Locator) {
	await expect(locator.locator('.lemma-sources [data-source-state="loaded"]')).toBeAttached();
	return locator.evaluate((root) => {
		function serialize(node: Node): unknown {
			if (node.nodeType === Node.TEXT_NODE) {
				const text = node.textContent?.replace(/\s+/g, ' ').trim();
				return text || null;
			}
			if (!(node instanceof Element)) return null;
			// Each context has its own review status. Compare the word and layout independently of that status.
			if (node.classList.contains('verification')) return null;
			return {
				tag: node.tagName.toLowerCase(),
				attributes: Object.fromEntries(
					[...node.attributes]
						.map(({ name, value }) => [name, value] as const)
						.sort(([a], [b]) => a.localeCompare(b))
				),
				children: [...node.childNodes].map(serialize).filter((child) => child !== null)
			};
		}
		return serialize(root);
	});
}

test.describe('landing @online', () => {
	test('the Portal follows the chosen theme even when it differs from the system', async ({
		page
	}) => {
		await page.emulateMedia({ colorScheme: 'light' });
		await page.addInitScript(() => localStorage.setItem('docenos-theme', 'dark'));
		await page.goto('/pl');
		const logo = page.getByRole('heading', { name: 'Doce Nos' }).locator('svg.portal');
		await expect(logo).toBeVisible();
		await expect(logo.locator('path').first()).toHaveCSS('fill', 'rgb(205, 158, 128)');
		await expect(logo.locator('path').last()).toHaveCSS('fill', 'rgb(215, 209, 202)');
		await page.locator('.preferences-button').click();
		await page.getByRole('button', { name: 'Jasny', exact: true }).click();
		await expect(logo.locator('path').first()).toHaveCSS('fill', 'rgb(152, 36, 51)');
		await expect(logo.locator('path').last()).toHaveCSS('fill', 'rgb(51, 46, 44)');
	});

	test('the CTA opens the book in the landing language', async ({ page }) => {
		await page.goto('/pl');
		await page.getByRole('link', { name: /Otwórz modlitewnik/ }).click();
		await page.waitForURL(atRoute('/app/pl'));
		// the catalog, alive — not merely a URL
		await expect(page.locator('.flow-title')).toHaveText('Ordo Missæ');
	});

	test('the language menu switches the landing, not the book', async ({ page }) => {
		await page.goto('/pl');
		await page.getByRole('button', { name: 'wybór języka' }).click();
		await page.locator('.menu ul a', { hasText: 'English' }).click();
		await page.waitForURL(atRoute('/en'));
		await expect(page.getByRole('link', { name: 'Open the prayer book' })).toBeVisible();
	});

	test('hreflang binds the two landings and the root', async ({ page, request }) => {
		for (const lang of ['pl', 'en']) {
			await page.goto(`/${lang}`);
			await expect(page.getByRole('heading', { name: 'Doce Nos', exact: true })).toBeVisible();
			await expect(page.locator('.specimen cite')).toHaveCount(1);
			await expect(page.locator('.passage button.word')).toHaveCount(4);
			await expect(page.locator('main')).not.toContainText('scrutábor');
			await expect(page.locator('.specimen cite')).toHaveText(
				lang === 'pl' ? 'Łk 11, 1' : 'Lk 11:1'
			);
			await expect(page.locator(`link[rel="canonical"]`)).toHaveAttribute(
				'href',
				`https://docenos.org/${lang}`
			);
			for (const l of ['pl', 'en']) {
				await expect(page.locator(`link[rel="alternate"][hreflang="${l}"]`)).toHaveAttribute(
					'href',
					`https://docenos.org/${l}`
				);
			}
			await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute(
				'href',
				'https://docenos.org/en'
			);
		}
		// the root router carries the pair too, for crawlers that land there
		const root = await (await request.get('/')).text();
		expect(root).toContain('hreflang="pl" href="https://docenos.org/pl"');
		expect(root).toContain('hreflang="en" href="https://docenos.org/en"');
	});

	test('the specimen is the book itself: the real control over the real verse', async ({
		page
	}) => {
		// The quotation uses the same text and mode controls as the reader.
		await page.goto('/pl');
		// by the level's identity, not its position: the display order is
		// łaciński · dwujęzyczny · interlinearny while the stored values keep meaning
		const radio = (level: number) => page.locator(`.specimen .help [data-level="${level}"]`);
		await expect(page.locator('.specimen .mode-tab')).toHaveText([
			'Łacina',
			'Przekład',
			'Interlinearnie'
		]);
		await expect(radio(1)).toHaveAttribute('aria-checked', 'true');
		await radio(0).click();
		await expect(page.locator('.passage rt')).toHaveCount(0);
		await expect(page.locator('.passage button.word')).toHaveText([
			'Dómine,',
			'doce',
			'nos',
			'oráre.'
		]);
		await radio(1).click();
		await expect(page.locator('.passage rt')).toHaveText(['Panie', 'naucz', 'nas', 'modlić się']);
		await radio(2).click();
		await expect(page.locator('.specimen .translation')).toContainText(
			'Panie, naucz nas modlić się.'
		);
		await expect(page.locator('.specimen rt')).toHaveCount(0);
		await page.goto('/en');
		await expect(page.locator('.specimen .mode-tab')).toHaveText([
			'Latin',
			'Bilingual',
			'Interlinear'
		]);
		await setHelp(page, 1);
		await expect(page.locator('.passage rt')).toHaveText(['Lord', 'teach', 'us', 'to pray']);
		await setHelp(page, 2);
		await expect(page.locator('.specimen .translation')).toContainText('Lord, teach us to pray.');
		await page.goto('/app/en/psalmi/118-he?v=34');
		await setHelp(page, 1);
		await expect(page.getByRole('button', { name: 'legem tuam: — Your law' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'corde meo. — my heart' })).toBeVisible();
		await setHelp(page, 2);
		await expect(page.locator('#v34.cited + .seg-extra .translation')).toContainText(
			'Give me understanding'
		);
	});

	test('the inline analysis opens on doce and follows each of the four words', async ({ page }) => {
		await page.goto('/pl');
		const panel = page.locator('aside.word-panel-inline');
		await expect(panel.locator('.form')).toHaveText('doce');
		await expect(panel.locator('a[href="/app/pl/lemma?l=doceo"]')).toBeVisible();
		await expect(panel.locator('.layer-label')).toHaveText(['hasło', 'forma']);
		await expect(panel.locator('.pronunciation-lead .pron')).toBeVisible();
		await expect(panel.locator('.close')).toHaveCount(0);
		await expect(panel).toHaveCSS('position', 'static');
		await expect(page.locator('#w002')).toHaveClass(/selected/);
		for (const [id, form] of [
			['w001', 'Dómine'],
			['w002', 'doce'],
			['w003', 'nos'],
			['w004', 'oráre']
		]) {
			await page.locator('#' + id).click();
			await expect(panel.locator('.form')).toHaveText(form);
			await expect(page.locator('.passage button.selected')).toHaveCount(1);
		}
	});

	test('the specimen grows downward without moving preceding content', async ({ page }) => {
		// The inline analysis varies substantially by word. It belongs to normal
		// document flow: content preceding it must stay anchored, while the footer
		// must follow its real height. Walk every word in both languages and at
		// both ends of the reading-size control rather than protecting only the
		// three forms that first exposed the movement on a tall monitor.
		await page.setViewportSize({ width: 3840, height: 2160 });
		for (const size of ['normal', 'largest']) {
			for (const lang of ['pl', 'en']) {
				await page.goto(`/${lang}`);
				await page.evaluate((step) => localStorage.setItem('docenos-reading', step), size);
				await page.goto(`/${lang}`);

				// Measure every word after the saved size and fonts load.
				await setHelp(page, 0);
				const words = page.locator('.specimen button[id^="w"]');
				await expect(words).toHaveCount(4);
				const ids = await words.evaluateAll((buttons) => buttons.map((button) => button.id));

				const readGeometry = () =>
					page.evaluate(() => {
						const top = (selector: string) =>
							document.querySelector(selector)!.getBoundingClientRect().top + scrollY;
						const specimen = top('.specimen');
						const panel = top('.word-panel-inline');
						const panelHeight = document
							.querySelector('.word-panel-inline')!
							.getBoundingClientRect().height;
						const footer = top('footer');
						return {
							title: top('main h1'),
							ways: top('.ways'),
							specimen: top('.specimen-section'),
							panel,
							panelHeight,
							panelOffset: panel - specimen,
							footer,
							footerAfterPanel: footer - panel - panelHeight,
							analysisHeight: document
								.querySelector('.word-panel-inline .inner')!
								.getBoundingClientRect().height
						};
					});

				const samples: Array<Record<string, number>> = [];
				for (const id of ids) {
					await page.locator(`#${id}`).click();
					samples.push(await readGeometry());
				}

				const spread = (rows: Array<Record<string, number>>, field: string) => {
					const values = rows.map((sample) => sample[field]);
					return Math.max(...values) - Math.min(...values);
				};
				expect(
					spread(samples, 'analysisHeight'),
					`${lang}/${size}: the test words did not exercise different analysis heights`
				).toBeGreaterThan(20);
				for (const anchor of ['title', 'ways', 'specimen', 'panel']) {
					expect(
						spread(samples, anchor),
						`${lang}/${size}: ${anchor} moved when the selected word changed`
					).toBeLessThanOrEqual(1);
				}
				expect(
					spread(samples, 'footer'),
					`${lang}/${size}: the footer did not follow the changing analysis height`
				).toBeGreaterThan(20);
				expect(
					spread(samples, 'footerAfterPanel'),
					`${lang}/${size}: the spacing after the analysis changed`
				).toBeLessThanOrEqual(1);

				// Reading modes change the text above the panel. The panel and footer
				// should both move down in flow, without re-aiming the title or the
				// start of the specimen around the new total height.
				const modeSamples: Array<Record<string, number>> = [];
				for (const level of [0, 1, 2]) {
					await page.locator(`.specimen .help [data-level="${level}"]`).click();
					modeSamples.push(await readGeometry());
				}
				expect(
					spread(modeSamples, 'panelOffset'),
					`${lang}/${size}: the modes did not exercise different text heights`
				).toBeGreaterThan(20);
				for (const anchor of ['title', 'ways', 'specimen']) {
					expect(
						spread(modeSamples, anchor),
						`${lang}/${size}: ${anchor} moved when the reading mode changed`
					).toBeLessThanOrEqual(1);
				}
				for (const follower of ['panel', 'footer']) {
					expect(
						spread(modeSamples, follower),
						`${lang}/${size}: ${follower} did not follow the changing specimen text`
					).toBeGreaterThan(20);
				}
				expect(
					spread(modeSamples, 'footerAfterPanel'),
					`${lang}/${size}: the spacing after the panel changed with the reading mode`
				).toBeLessThanOrEqual(1);
			}
		}
	});

	test('a lemma opened from the specimen has a stable prayer-book home', async ({ page }) => {
		await page.goto('/pl');
		await page.locator('aside.word-panel-inline a[href="/app/pl/lemma?l=doceo"]').click();
		await page.waitForURL(atRoute('/app/pl/lemma', '?l=doceo'));
		const trail = page.locator('nav .trail');
		await expect(trail.locator('a')).toHaveCount(1);
		await expect(trail.locator('a.home')).toHaveAttribute('href', '/app/pl');
		await expect(trail.locator('a.home')).toHaveAttribute(
			'aria-label',
			'strona główna modlitewnika'
		);
	});

	test('the landing and reader render one analysis component', async ({ page }) => {
		await page.setViewportSize({ width: 1024, height: 1000 });
		const frame = page.locator('aside.panel');
		const appearance = () =>
			frame.evaluate((el) => {
				const style = getComputedStyle(el);
				return {
					width: style.width,
					background: style.backgroundColor,
					border: style.border,
					radius: style.borderRadius,
					shadow: style.boxShadow,
					padding: getComputedStyle(el.querySelector('.inner')!).padding
				};
			});
		await page.goto('/pl');
		await page.locator('#w001').click();
		const specimen = page.locator('.word-panel-inline .word-analysis');
		const landing = await analysisTree(specimen);
		const inline = await appearance();
		await expect(frame).toHaveCSS('position', 'static');
		await expect(frame.locator('.inner')).toHaveCSS('overflow-y', 'visible');

		await page.goto('/app/pl/psalmi/118-he?w=w004');
		const panel = page.locator('aside.panel .word-analysis');
		const reader = await analysisTree(panel);
		expect(landing).toEqual(reader);
		await expect(frame).toHaveAttribute('data-floating', 'true');
		expect(inline).toEqual(await appearance());
	});

	test('no rejected word-note citation survives on the landing or its original psalm', async ({
		page
	}) => {
		await page.goto('/pl');
		for (const id of ['w001', 'w002', 'w003', 'w004']) {
			await page.locator('#' + id).click();
			await expect(page.locator('.word-panel-inline details.source-notes')).toHaveCount(0);
			await expect(page.locator('.word-panel-inline')).not.toContainText('Allen and Greenough');
		}
		await page.goto('/app/pl/psalmi/118-he?w=w020');
		await expect(page.locator('aside.panel')).toBeVisible();
		await expect(page.locator('aside.panel')).not.toContainText('Allen and Greenough');
	});

	test('the citation belongs to the interactive quotation alone', async ({ page }) => {
		await page.goto('/pl');
		await expect(page.getByText('Łk 11, 1', { exact: true })).toHaveCount(1);
		await expect(page.locator('main a[href*="118-he"]')).toHaveCount(0);
		await expect(page.locator('.specimen cite')).toHaveText('Łk 11, 1');
	});

	test('only available ways into the book are links', async ({ page }) => {
		await page.goto('/pl');
		await expect(page.locator('a.way')).toHaveCount(2);
		await expect(page.locator('.way.primary')).toHaveAttribute('href', '/app/pl');
		const future = page.locator('.future');
		await expect(future).toContainText('W przygotowaniu');
		for (const channel of ['Google Play', 'App Store', 'F-Droid'])
			await expect(future).toContainText(channel);
		await expect(future.locator('a,button')).toHaveCount(0);
	});

	test('the invitation and specimen share a spread on desktop and stack on phones', async ({
		page
	}) => {
		for (const lang of ['en', 'pl']) {
			for (const width of [1280, 390]) {
				await page.setViewportSize({ width, height: 900 });
				await page.goto('/' + lang);
				await page.evaluate(() => document.fonts.ready);
				const intro = await page.locator('.intro').boundingBox();
				const sample = await page.locator('.specimen').boundingBox();
				if (width > 900) expect(intro!.x + intro!.width).toBeLessThan(sample!.x);
				else expect(intro!.y + intro!.height).toBeLessThan(sample!.y);
				for (const way of await page.locator('.way').all()) {
					const centres = await way.evaluate((el) =>
						[el, el.querySelector('svg')!].map((e) => {
							const r = e.getBoundingClientRect();
							return r.y + r.height / 2;
						})
					);
					expect(Math.abs(centres[0] - centres[1])).toBeLessThanOrEqual(1);
				}
			}
		}
	});

	test('the invitation is distinct from the download and unavailable channels', async ({
		page
	}) => {
		await page.goto('/pl');
		const primary = page.locator('.way.primary');
		await expect(primary).toBeVisible();
		await expect(primary).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
		await expect(page.locator('.download')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
		await expect(page.locator('.future')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
		await expect(page.locator('.future')).toHaveCSS('border-top-width', '0px');
	});

	test('the download link points to the published book for this build', async ({ page }) => {
		const { version } = pkg;
		await page.goto('/en');
		const zip = page.locator('a.way', { hasText: 'ZIP file' });
		const releases = 'https://github.com/docenos/docenos/releases';
		if (process.env.CF_PAGES_BRANCH && process.env.CF_PAGES_BRANCH !== 'release') {
			await expect(zip).toHaveAttribute('href', releases + '/latest');
			await expect(zip).toContainText('from the GitHub release');
			await expect(zip.locator('.way-version')).toHaveCount(0);
		} else {
			await expect(zip).toHaveAttribute(
				'href',
				releases +
					'/download/v' +
					version +
					'/' +
					(version === '0.11.0' ? 'Scrutabor' : 'DoceNos') +
					'-v' +
					version +
					'.zip'
			);
			await expect(zip).toContainText('a copy to keep');
			await expect(zip.locator('.way-version')).toHaveText('v' + version);
		}
	});

	test('the privacy page states the promise in both languages', async ({ page }) => {
		await page.goto('/pl/privacy');
		await expect(page.locator('h1')).toHaveText('Prywatność');
		// The lead names cookies and profiling. The page explains what is
		// measured in the paragraphs below (tests/privacy.spec.ts).
		await expect(page.locator('.lede')).toContainText('nie używa plików cookie');
		await page.goto('/en/privacy');
		await expect(page.locator('h1')).toHaveText('Privacy');
		await expect(page.locator('.lede')).toContainText('without an account or cookies');
		await expect(page.locator('.trail a.back')).toHaveAttribute('href', '/en');
		// the store-facing URL must not silently become a 404 shell
		expect((await page.request.get('/en/privacy')).status()).toBe(200);
	});

	test('the support page offers real contact in both languages', async ({ page }) => {
		await page.goto('/pl/support');
		await expect(page.locator('h1')).toHaveText('Kontakt');
		// the way back stands top-left as on every page of the book, but
		// here home is the landing, not the catalog
		await expect(page.locator('.trail a.back')).toHaveAttribute('href', '/pl');
		// the two channel descriptions share one left edge (a grid, not
		// per-row flex — and not the .what class, which app.css centres)
		const edges = await page
			.locator('.channel-note')
			.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));
		expect(edges[0]).toBe(edges[1]);
		await expect(page.getByRole('link', { name: 'zgłoszenia do aplikacji' })).toHaveAttribute(
			'href',
			'https://github.com/docenos/docenos/issues'
		);
		await expect(page.getByRole('link', { name: 'zgłoszenia do tekstów' })).toHaveAttribute(
			'href',
			'https://github.com/docenos/docenos-corpus/issues'
		);
		await expect(page.getByText('Zgłoszenia na GitHubie są publiczne.')).toBeVisible();
		await page.goto('/en/support');
		await expect(page.locator('h1')).toHaveText('Contact');
		await expect(page.getByRole('link', { name: 'app issues' })).toBeVisible();
		await expect(page.getByRole('link', { name: 'text and translation issues' })).toBeVisible();
		await expect(page.getByText('GitHub issues are public.')).toBeVisible();
		expect((await page.request.get('/en/support')).status()).toBe(200);
	});

	test('readers can email the controller and find the retention period', async ({ page }) => {
		for (const [lang, heading, period, recovery] of [
			['pl', 'Korespondencja', 'Po 30 dniach', 'kolejne 25 dni'],
			['en', 'Email correspondence', 'after 30 days', 'another 25 days']
		]) {
			await page.goto(`/${lang}/support`);
			const address = page.getByRole('link', { name: 'contact@scrutabor.org', exact: true });
			await expect(address).toHaveAttribute('href', 'mailto:contact@scrutabor.org');
			await page.locator(`a[href="/${lang}/privacy#email"]`).click();
			const email = page.getByRole('region', { name: heading, exact: true });
			await expect(email).toContainText('Jakub Stefański');
			await expect(email.locator('a[href="mailto:contact@scrutabor.org"]')).toBeVisible();
			await expect(email).toContainText(period);
			await expect(email).toContainText(recovery);
		}
	});

	test('the landing subpages stand centered on a wide screen', async ({ page }) => {
		// Both subpages cap their column at 34rem inside a wider stretch-flex
		// page; without margin-inline auto the block hugs the left and the
		// misalignment only shows past the page's own max-width.
		await page.setViewportSize({ width: 1920, height: 900 });
		for (const path of ['/pl/support', '/en/privacy']) {
			await page.goto(path);
			const centre = await page.locator('main').evaluate((el) => {
				const r = el.getBoundingClientRect();
				return Math.round(r.x + r.width / 2);
			});
			expect(centre, `${path} main centre at 1920px`).toBe(960);
		}
	});

	test('nothing runs off a 320px screen at the largest reading size', async ({ page }) => {
		// The sweep in small-screens.spec walks the BOOK: every page it names
		// sits under /app, so the landing and its subpages were the one shape
		// nobody measured at a phone's width — and two faults were waiting
		// there at once. The help slider under the specimen never took its
		// narrow layout, because its container query had no container to
		// answer and "full translation" ran off the edge of an English phone.
		// The support page sets its channels as a grid on a track that cannot
		// break, and pushed the whole page 40px sideways. Largest print on the
		// narrowest phone is the reader this book is set for.
		await page.setViewportSize({ width: 320, height: 568 });
		await page.goto('/pl');
		await page.evaluate(() => localStorage.setItem('docenos-reading', 'largest'));
		const damage: string[] = [];
		for (const path of ['/pl', '/en', '/pl/support', '/en/support']) {
			await page.goto(path);
			// the setting took: 22.4px is the largest of the three steps
			await expect(page.locator('html')).toHaveCSS('font-size', '22.4px');
			const over = await page.evaluate(() => {
				const de = document.documentElement;
				return de.scrollWidth - de.clientWidth;
			});
			if (over > 0) damage.push(`${path}: +${over}px`);
		}
		expect(damage, `the page scrolls sideways:\n  ${damage.join('\n  ')}`).toEqual([]);
	});

	test('the footer reaches the public source', async ({ page }) => {
		await page.goto('/en');
		await expect(page.getByRole('link', { name: 'source code on GitHub' })).toHaveAttribute(
			'href',
			'https://github.com/docenos'
		);
	});
});
