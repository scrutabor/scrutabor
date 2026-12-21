// The reading size: three steps, set once, kept.
import { preference, expect, settled, test } from './fixtures';
import { interlinearGeometry } from './interlinear-geometry';
import type { Page } from '@playwright/test';

const trigger = (page: Page) => page.getByRole('button', { name: 'Reading preferences' });
const sizes = { normal: '100%', larger: '120%', largest: '140%' } as const;
const row = (page: Page, name: keyof typeof sizes) =>
	page.locator('dialog.preferences').getByRole('button', { name: sizes[name], exact: true });
async function choose(page: Page, name: keyof typeof sizes) {
	await preference(page, sizes[name]);
	await expect(page.locator('html')).toHaveAttribute('data-reading', name);
}

const size = (page: Page) =>
	page.evaluate(() => ({
		// the knob is the ROOT size — every size in the app is a multiple of
		// it, which is the point: a reader who needs large print needs it on
		// the catalogue and the word panel too, not only on the Latin
		root: getComputedStyle(document.documentElement).fontSize,
		latin: parseFloat(getComputedStyle(document.querySelector('.verse')!).fontSize),
		gloss: parseFloat(getComputedStyle(document.querySelector('.verse rt')!).fontSize),
		// A shared Ordinary prayer deliberately has no V./R. mark: the whole
		// text is the faithful's part, so there is no dialogue to distinguish.
		// Tests which need the mark use a marked text; persistence checks need
		// only the root and must not assume every reading surface has one.
		mark: document.querySelector('.verse .mark')
			? parseFloat(getComputedStyle(document.querySelector('.verse .mark')!).fontSize)
			: Number.NaN
	}));

test('the control says what it is on, and what else it could be', async ({ page }) => {
	// It was a button that cycled, and the owner's verdict was that it told
	// him neither — the text changed size and nothing said which of three
	// steps he had landed on or what the others were.
	await page.goto('/app/en/ordinarium/credo');
	await expect(trigger(page)).toBeVisible();
	await trigger(page).click();
	const options = page.getByRole('group', { name: 'Text size' }).getByRole('button');
	await expect(options).toHaveText(Object.values(sizes));
	await expect(row(page, 'normal')).toHaveAttribute('aria-pressed', 'true');
	await row(page, 'largest').click();
	await expect(row(page, 'largest')).toHaveAttribute('aria-pressed', 'true');
	await expect(row(page, 'normal')).toHaveAttribute('aria-pressed', 'false');
	await page.keyboard.press('Escape');
	await trigger(page).click();
	await expect(row(page, 'largest')).toHaveAttribute('aria-pressed', 'true');
});

test('it answers on the pages with no Latin on them too', async ({ page }) => {
	// The other half of the same fault: on the landing and the Ordo index
	// there is nothing to resize, so a cycling button changed the stored
	// setting and NOTHING a reader could see. It read as broken. The menu
	// shows the setting itself, so it answers wherever it is pressed.
	for (const url of ['/app/en', '/app/en/ordo']) {
		await page.goto(url);
		expect(await page.locator('.verse').count(), `${url} has no reading text`).toBe(0);
		await choose(page, 'larger');
		await expect(page.locator('html')).toHaveCSS('font-size', '19.2px');
		await choose(page, 'normal');
		await expect(page.locator('html')).toHaveCSS('font-size', '16px');
	}
});

test('three steps, each larger than the last', async ({ page }) => {
	await page.goto('/app/en/ordinarium/confiteor');
	const seen: number[] = [];
	for (const step of ['normal', 'larger', 'largest'] as const) {
		await choose(page, step);
		seen.push((await size(page)).latin);
	}
	expect(seen[1]).toBeGreaterThan(seen[0]);
	expect(seen[2]).toBeGreaterThan(seen[1]);
});

test('the apparatus grows with the face, not after it', async ({ page }) => {
	// The whole reason the size had to become one knob: five sizes and the
	// entire vertical rhythm used to be absolute, so the Latin would have
	// grown and the glosses, marks and rubrics stayed where they were.
	await page.goto('/app/en/ordinarium/confiteor');
	await choose(page, 'normal');
	const small = await size(page);
	await choose(page, 'largest');
	const large = await size(page);

	expect(large.latin, 'the reading face followed').toBeGreaterThan(small.latin * 1.3);
	for (const part of ['gloss', 'mark'] as const) {
		const before = small[part] / small.latin;
		const after = large[part] / large.latin;
		expect(Math.abs(after - before), `the ${part} kept its proportion`).toBeLessThan(0.02);
	}
});

test('the choice survives the page, the navigation and the reload', async ({ page }) => {
	await page.goto('/app/en/ordinarium/confiteor');
	await choose(page, 'larger');
	const chosen = (await size(page)).root;
	expect(chosen).not.toBe('16px');

	await page.goto('/app/en/ordinarium/credo');
	expect((await size(page)).root, 'kept across a navigation').toBe(chosen);

	await page.reload();
	await settled(page);
	expect((await size(page)).root, 'kept across a reload').toBe(chosen);
	await trigger(page).click();
	await expect(row(page, 'larger')).toHaveAttribute('aria-pressed', 'true');
});

test('a reader who asked for large print never sees the page start small', async ({ page }) => {
	// app.html resolves the stored size in <head>, before anything is
	// drawn — the same treatment the theme gets. If it were left to the
	// component's onMount the page would paint at the default size first.
	await page.goto('/app/en/ordinarium/confiteor');
	await choose(page, 'largest');
	await page.goto('/app/en/ordinarium/credo');
	const set = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
	expect(set, 'the size is on the document from the <head> script').toBe('22.4px');
});

test('the control is wherever the reader is', async ({ page }) => {
	// It is a setting, so it lives with the theme and the language rather
	// than on the reading surfaces (decisions #20) — which means it has to
	// be on the landing too, or it could only be changed while reading.
	for (const url of [
		'/app/en',
		'/app/en/ordinarium/credo',
		'/app/en/ordo/canon',
		'/app/en/grammatica'
	]) {
		await page.goto(url);
		await expect(trigger(page), `no way to set the size on ${url}`).toBeVisible();
	}
});

test('the settings icon and language label have centred touch targets', async ({ page }) => {
	await page.goto('/app/en/ordinarium/credo');
	const language = page.locator('.book-nav .menu > button');
	await expect(language).toHaveText('EN');
	await expect(language.locator('svg')).toHaveCount(0);
	await expect(trigger(page)).toHaveText('');
	await expect(trigger(page).locator('svg')).toBeVisible();
	const bar = page.locator('.book-top');
	for (const prop of ['font-family', 'font-size', 'font-weight']) {
		await expect(language).toHaveCSS(
			prop,
			await bar.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)
		);
	}
	for (const width of [320, 1024]) {
		await page.setViewportSize({ width, height: 800 });
		const a = (await trigger(page).boundingBox())!;
		const b = (await language.boundingBox())!;
		expect(a.x).toBeGreaterThanOrEqual(b.x + b.width);
		expect(Math.min(a.width, a.height, b.width, b.height)).toBeGreaterThanOrEqual(44);
		expect(a.y + a.height / 2).toBeCloseTo(b.y + b.height / 2, 0);
	}
});

test('the long Mass movement name wraps only between words at the largest size', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 800 });
	await page.addInitScript(() => localStorage.setItem('scrutabor-reading', 'largest'));
	for (const [path, selector] of [
		['/app/en/ordo', '.movement-title'],
		['/app/en/ordo/catechumenorum', '.titles h1']
	]) {
		await page.goto(path);
		await expect(page.locator('html')).toHaveAttribute('data-reading', 'largest');
		const title = page.locator(selector).filter({ hasText: 'Missa Catechumenórum' });
		const lines = await title.evaluate((el) => {
			const range = document.createRange();
			range.selectNodeContents(el);
			range.setStart(el.firstChild!, 'Missa '.length);
			return range.getClientRects().length;
		});
		expect(lines, path).toBe(1);
	}
});

test('largest print on the smallest phone still holds together', async ({ page }) => {
	// The case the whole setting exists for, and the one most likely to
	// break: the biggest face in the narrowest column. A token that
	// fragments orphans its punctuation onto the next line; a gloss that
	// breaks reads as two glosses of two different words.
	await page.setViewportSize({ width: 320, height: 800 });
	for (const url of [
		'/app/pl/ordinarium/credo',
		'/app/en/ordo/canon',
		'/app/pl/orationes/pater-noster'
	]) {
		await page.goto(url);
		await page.evaluate(() => localStorage.setItem('scrutabor-reading', 'largest'));
		await page.reload();
		await settled(page);
		const damage = await page.evaluate(() => ({
			root: getComputedStyle(document.documentElement).fontSize,
			splitTokens: [...document.querySelectorAll('.verse .token')]
				.filter((t) => t.getClientRects().length !== 1)
				.map((t) => t.textContent?.trim()),
			overflowing: document.documentElement.scrollWidth > document.documentElement.clientWidth,
			modeRows: (() => {
				const options = [...document.querySelectorAll('.help .option')];
				if (!options.length) return 1;
				return new Set(options.map((o) => Math.round(o.getBoundingClientRect().top))).size;
			})()
		}));
		expect(damage.root, `${url}: the size did not take`).toBe('22.4px');
		expect(damage.splitTokens, `${url}: a token fragmented`).toEqual([]);
		const pairs = await page.locator('main').evaluate(interlinearGeometry);
		expect(pairs.length, `${url}: no interlinear pairs measured`).toBeGreaterThan(0);
		const brokenGlosses = pairs.filter(
			(pair) => pair.captionInk.rows > 1 && pair.captionUnwrappedWidth <= pair.availableWidth - 1
		);
		expect(
			brokenGlosses.map((pair) => pair.text),
			`${url}: a fitting gloss broke across lines`
		).toEqual([]);
		expect(damage.overflowing, `${url}: the page scrolls sideways`).toBe(false);
		// and the three mode words hold one line — the control fits by the
		// row wrapping as a whole, never by a word fragmenting off
		expect(damage.modeRows, `${url}: the mode words broke across lines`).toBe(1);
	}
});

test('the mode words hold their row at the smallest screen and the largest print', async ({
	page
}) => {
	// 320px at the largest print is where every control has the least
	// room in the book. The words must hold ONE line and their INK must
	// stay inside the tabella's own frame — the frame clips its overflow,
	// so a viewport check alone cannot see a word being cut (a reviewer
	// caught exactly that hole). Both languages, because their font metrics
	// and labels impose different bounds (the Polish row is now longest).
	await page.setViewportSize({ width: 320, height: 800 });
	for (const lang of ['pl', 'en']) {
		await page.goto(`/app/${lang}/ordo/praeparatio`);
		await page.evaluate(() => localStorage.setItem('scrutabor-reading', 'largest'));
		await page.reload();
		await settled(page);
		const shape = await page.evaluate(() => {
			const frame = document.querySelector('.reader-tabs')!.getBoundingClientRect();
			const options = [...document.querySelectorAll('.help .option')];
			const inks = options.map((o) => o.querySelector('.mode-tab')!.getBoundingClientRect());
			return {
				rows: new Set(options.map((o) => Math.round(o.getBoundingClientRect().top))).size,
				inkRows: new Set(inks.map((b) => Math.round(b.top))).size,
				insideFrame: inks.every((b) => b.left >= frame.left + 1 && b.right <= frame.right - 1),
				tappable: options.every((o) => o.getBoundingClientRect().height >= 44)
			};
		});
		expect(shape.rows, `${lang}: the mode words broke across lines`).toBe(1);
		expect(shape.inkRows, `${lang}: a separator and its word split internally`).toBe(1);
		expect(shape.insideFrame, `${lang}: a mode word was clipped by the frame`).toBe(true);
		expect(shape.tappable, `${lang}: a mode word fell under the touch floor`).toBe(true);
	}
});
