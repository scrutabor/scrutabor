import { atRoute, test, expect, setHelp, settled } from './fixtures';
import type { Locator } from '@playwright/test';
import { M } from '../src/lib/i18n';
import { portal } from '../src/lib/assets/portal';

async function expectCentredClose(menu: Locator) {
	const offset = await menu.locator('header').evaluate((header) => {
		const centre = (element: Element) => {
			const box = element.getBoundingClientRect();
			return box.top + box.height / 2;
		};
		return Math.abs(
			centre(header.querySelector('button svg')!) - centre(header.querySelector('h2')!)
		);
	});
	expect(offset).toBeLessThan(1);
}

test('psalm numbers and words keep separate targets when numbers are switched off and on', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 820 });
	await page.goto('/app/en/psalmi/118-he');
	const line = page.locator('#v34');
	const marker = line.locator('.verse-number');
	const first = line.locator('.word').first();
	for (const mode of [1, 2, 0] as const) {
		await setHelp(page, mode);
		const mark = (await marker.boundingBox())!;
		const x = (await first.boundingBox())!.x;
		expect(mark.x + mark.width).toBeLessThanOrEqual(x + 1);
		await page.locator('.preferences-button').click();
		await page.locator('.numbers').click();
		await page.locator('.done').click();
		await expect(marker).toBeHidden();
		expect((await first.boundingBox())!.x).toBeGreaterThanOrEqual(10);
		await page.locator('.preferences-button').click();
		await page.locator('.numbers').click();
		await page.locator('.done').click();
		await expect(marker).toBeVisible();
	}
	await marker.click();
	await expect(page).toHaveURL(/[?&]v=34$/);
});

test(
	'selected prayer lines include the number inside the rule without shifting it',
	{ tag: '@commit' },
	async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		for (const [prayer, id] of [
			['ave-maria', 's01'],
			['te-deum', 's12']
		]) {
			await page.goto('/app/en/orationes/' + prayer);
			const button = page.locator('#' + id + ' .segment-control[data-line]');
			const geometry = () =>
				button.evaluate((control) => {
					const verse = control.closest('.verse')!;
					const edge =
						verse.getBoundingClientRect().left +
						parseFloat(getComputedStyle(verse, '::before').left);
					const number = getComputedStyle(control, '::before');
					const left = control.getBoundingClientRect().left + parseFloat(number.left);
					return {
						edge,
						left,
						right: left + parseFloat(number.width),
						text: verse.getBoundingClientRect().left
					};
				});
			const before = await geometry();
			await button.press('Enter');
			await expect(button).toHaveAttribute('aria-pressed', 'true');
			const after = await geometry();
			expect(after).toEqual(before);
			expect(after.edge).toBeGreaterThan(0);
			expect(after.left - after.edge).toBeGreaterThanOrEqual(4);
			expect(after.right).toBeCloseTo(after.text, 0);
		}
	}
);

test('the keyboard moves through role choices without paging through Mass', async ({ page }) => {
	await page.goto('/app/en/ordo/canon?dies=2026-12-20');
	const opener = page.locator('.picker[data-kind=role] .picker-trigger');
	await opener.press('Enter');
	await expect(page.getByRole('radio', { name: 'the faithful', exact: true })).toBeFocused();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByRole('radio', { name: 'server', exact: true })).toBeChecked();
	await page.keyboard.press('Escape');
	await expect(opener).toBeFocused();
	await expect(opener).toHaveText('Server');
	await expect(page).toHaveURL(/ordo\/canon\?dies=2026-12-20/);
});
test('appearance owns its accent, follows the system on Auto and resets with reading preferences', async ({
	page
}) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('/app/en/orationes/te-deum');
	const html = page.locator('html');
	const accent = () =>
		html.evaluate((el) => getComputedStyle(el).getPropertyValue('--accent').trim());
	expect(await accent()).toBe('#982433');
	await page.emulateMedia({ colorScheme: 'dark' });
	await expect(html).toHaveAttribute('data-theme', 'dark');
	expect(await accent()).toBe('#d8a07d');
	const open = page.getByRole('button', { name: 'Reading preferences' });
	const dialog = page.getByRole('dialog', { name: 'Reading preferences' });
	await open.click();
	await expect(dialog).toBeVisible();
	await expect
		.poll(() => dialog.evaluate((el) => getComputedStyle(el, '::backdrop').backgroundColor))
		.toBe('rgba(0, 0, 0, 0)');
	await expect(dialog.locator('legend')).toHaveText(['Appearance', 'Text size', 'Line spacing']);
	await expect(dialog.getByText(/accent/i)).toHaveCount(0);
	await expect(dialog.getByRole('button', { name: 'Auto' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	for (const name of ['Light', '120%', 'Relaxed', 'Line numbers', 'Done'])
		await dialog.getByText(name, { exact: true }).click();
	await page.reload();
	await settled(page);
	for (const [key, value] of Object.entries({
		theme: 'light',
		reading: 'larger',
		spacing: 'relaxed',
		numbers: 'off'
	}))
		await expect(html).toHaveAttribute('data-' + key, value);
	expect(await accent()).toBe('#982433');
	const line = page.locator('.segment-control[data-line]').first();
	const number = () => line.evaluate((el) => getComputedStyle(el, '::before').display);
	expect(await number()).toBe('none');
	await open.click();
	await dialog.getByText('Defaults').click();
	await page.keyboard.press('Escape');
	await expect(open).toBeFocused();
	for (const [key, value] of Object.entries({
		theme: 'dark',
		reading: 'normal',
		spacing: 'standard',
		numbers: 'on'
	}))
		await expect(html).toHaveAttribute('data-' + key, value);
	expect(await number()).not.toBe('none');
});
test(
	'one bookmark follows the reading language across the menu and home',
	{ tag: '@reader' },
	async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto('/app/en/orationes/ave-maria');
		const save = page.locator('.book-top .save');
		await save.click();
		expect(
			await page.evaluate(() => JSON.parse(localStorage.getItem('docenos-bookmarks')!))
		).toEqual(['/orationes/ave-maria']);
		await page.locator('.menu button').click();
		await page.locator('.menu-row[lang=pl]').click();
		await expect(page).toHaveURL(atRoute('/app/pl/orationes/ave-maria'));
		await expect(save).toHaveAttribute('aria-pressed', 'true');
		await page.locator('.mobile-menu').click();
		await page.locator('dialog .sections button').last().click();
		const saved = page.locator('dialog .saved-row a');
		await expect(saved).toHaveAttribute('href', '/app/pl/orationes/ave-maria');
		await expect(saved.locator('small')).toHaveText('Zdrowaś Maryjo');
		await page.keyboard.press('Escape');
		await page.goto('/app/pl');
		const preview = page.locator('.bookmarks .entry');
		await expect(preview.locator('small')).toHaveText('Zdrowaś Maryjo');
		await preview.click();
		await expect(page).toHaveURL(atRoute('/app/pl/orationes/ave-maria'));
		await save.click();
		await page.goto('/app/en/orationes/ave-maria');
		await expect(save).toHaveAttribute('aria-pressed', 'false');
	}
);

async function expectSingleLineLabels(controls: Locator) {
	const lines = await controls.evaluateAll((buttons) =>
		buttons.map((button) => {
			const range = document.createRange();
			range.selectNodeContents(button.lastChild!);
			return range.getClientRects().length;
		})
	);
	expect(lines).toEqual([1, 1, 1, 1]);
}

test(
	'dark menu labels fit at the largest text size on phones and tablets',
	{ tag: '@reader' },
	async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 780 });
		await page.emulateMedia({ colorScheme: 'dark' });
		await page.addInitScript(() => localStorage.setItem('docenos-reading', 'largest'));
		await page.goto('/app/en');
		await expect(page.locator('html')).toHaveAttribute('data-reading', 'largest');
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
		await page.locator('.mobile-menu').click();
		const sections = page.locator('dialog .sections button');
		await expect(sections).toHaveCount(4);
		await page.evaluate(() => document.fonts.ready);
		await expectSingleLineLabels(sections);
		const boxes = await sections.evaluateAll((buttons) =>
			buttons.map((b) => b.getBoundingClientRect().toJSON())
		);
		expect(new Set(boxes.map((b) => b.top)).size).toBe(1);
		for (const box of boxes) {
			expect(box.height).toBeGreaterThanOrEqual(44);
			expect(box.right).toBeLessThanOrEqual(320);
		}
		await sections.last().click();
		await expect(sections.last()).toHaveAttribute('aria-pressed', 'true');
		await expect(page.locator('.listing .empty')).toBeVisible();
		expect((await sections.last().boundingBox())!.y).toBe(boxes[3].top);
		await expect(sections.first()).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
		await page.goto('/app/en/orationes/ave-maria');
		await page.locator('.mobile-menu').click();
		await expectSingleLineLabels(sections);
		await sections.last().click();
		await expectSingleLineLabels(sections);
		await page.setViewportSize({ width: 820, height: 1180 });
		const rail = page.locator('.rail-items button');
		await expect(rail.last()).toHaveAttribute('aria-expanded', 'true');
		await expectSingleLineLabels(rail);
	}
);

test('the mobile wordmark aligns its capitals with the menu icon', async ({ page }) => {
	await page.setViewportSize({ width: 430, height: 900 });
	await page.addInitScript(() => localStorage.setItem('docenos-reading', 'largest'));
	await page.goto('/app/pl');
	await settled(page);
	const offset = await page.locator('.book-top .wordmark').evaluate(async (mark) => {
		await document.fonts.ready;
		// Measure the capitals from the text baseline, independent of the line box.
		const cap = document.createElement('span');
		cap.style.cssText = 'display:inline-block;width:0;height:1cap;vertical-align:baseline';
		mark.append(cap);
		const letters = cap.getBoundingClientRect();
		cap.remove();
		const menu = document.querySelector('.mobile-menu svg')!.getBoundingClientRect();
		return Math.abs(letters.top + letters.height / 2 - (menu.top + menu.height / 2));
	});
	expect(offset).toBeLessThan(1);
});

test('the mobile header shows the name and the menu links search and home', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 720 });
	await page.goto('/app/pl/orationes/ave-maria');
	await page.locator('.mobile-menu').click();
	const menu = page.getByRole('dialog', { name: 'Menu' });
	const home = menu.getByRole('link', { name: M.pl.bookHome });
	const search = menu.getByRole('link', { name: M.pl.searchLabel });
	await expect(menu.getByRole('searchbox')).toHaveCount(0);
	await expect(home).toHaveAttribute('href', '/app/pl');
	await expect(search).toHaveAttribute('href', '/app/pl/search');
	for (const link of [home, search]) {
		await expect(link.locator('svg')).toBeVisible();
		await expect(link).toHaveCSS('min-height', '44px');
		expect((await link.boundingBox())!.width).toBeGreaterThanOrEqual(44);
	}
	await home.click();
	await expect(page).toHaveURL(atRoute('/app/pl'));
	await settled(page);
	await expect(menu).toBeHidden();
	const mark = page.locator('.book-nav svg.portal:visible');
	await expect(mark).toHaveCount(0);
	await expect(page.locator('.book-top .wordmark')).toHaveText('Doce Nos');
	await expect(page.locator('.book-top .wordmark')).toBeVisible();
	await page.setViewportSize({ width: 1024, height: 720 });
	await expect(mark).toHaveCount(1);
	await expect(mark).toHaveAttribute('width', '31');
	await expect(mark.locator('path').first()).toHaveAttribute('d', portal.medium);
	await expect(mark.locator('path').last()).toHaveAttribute('d', portal.letter);
	await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /^data:image\/svg\+xml/);
});

test('The menu holds global search and saved readings on the phone', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 720 });
	await page.goto('/app/en/orationes/signum-crucis');
	await expect(page.locator('.book-top .search-trigger')).toHaveCount(0);
	await expect(page.locator('.book-rail')).toBeHidden();
	await page.getByRole('button', { name: 'Bookmark this reading' }).click();
	await page.goto('/app/en/ordo');
	await page.getByRole('button', { name: 'Menu', exact: true }).click();
	const menu = page.getByRole('dialog', { name: 'Menu' });
	await expectCentredClose(menu);
	await expect(menu.locator('.search-trigger')).toHaveText('Search');
	await expect(menu.locator('.search-trigger')).toBeVisible();
	await menu.getByText('Bookmarks', { exact: true }).click();
	await menu.getByRole('link', { name: /Signum crucis/ }).click();
	await expect(page.locator('h1')).toHaveText('Signum crucis');
	await expect(page.locator('.save')).toHaveAttribute('aria-pressed', 'true');
	await page.locator('.save').click();
	await expect(page.locator('.save')).toHaveAttribute('aria-pressed', 'false');
	await page.getByRole('button', { name: 'Menu', exact: true }).click();
	await menu.locator('.search-trigger').click();
	await expect(page.getByRole('searchbox')).toBeFocused();
});
test('the desktop menu extends the permanent rail and switches sections in place', async ({
	page
}) => {
	await page.setViewportSize({ width: 1024, height: 810 });
	await page.goto('/app/pl/orationes/te-deum');
	await page.evaluate(() => localStorage.setItem('docenos-rail', 'closed'));
	await page.reload();
	await settled(page);
	const rail = page.locator('.book-rail');
	await expect(rail).toBeVisible();
	await expect(page.locator('.book-top .collapse')).toHaveCount(0);
	const prayers = rail.getByRole('button', { name: 'Modlitwy' });
	const psalms = rail.getByRole('button', { name: 'Psalmy' });
	await prayers.click();
	const panel = page.getByRole('dialog', { name: 'Modlitwy' });
	await expectCentredClose(panel);
	await expect(panel.getByRole('link', { name: /Te Deum/ }).first()).toBeVisible();
	await expect(panel.getByRole('heading', { name: /^modlitwy$/i })).toHaveCount(1);
	await expect(panel.getByRole('heading', { name: /^litanie$/i })).toHaveCount(1);
	const rect = (await rail.boundingBox())!;
	expect(await panel.boundingBox()).toMatchObject({ x: rect.x + rect.width, y: 0, height: 810 });
	await expect(prayers).toHaveAttribute('aria-expanded', 'true');
	await psalms.click();
	await expect(prayers).toHaveAttribute('aria-expanded', 'false');
	await expect(
		page.getByRole('dialog', { name: 'Psalmy' }).locator('.listing a').first()
	).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(psalms).toBeFocused();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await prayers.click();
	await prayers.click();
	await expect(panel).toHaveCount(0);
	await expect(rail).toBeVisible();
	await prayers.click();
	await page.mouse.click(975, 430);
	await expect(panel).toHaveCount(0);
	await expect(rail).toBeVisible();
});

test('the Mass index lists movements, reserving reading modes for the texts', async ({ page }) => {
	await page.goto('/app/en/ordo?dies=2026-12-20');
	await expect(page.locator('.reader-tabs, .help .option')).toHaveCount(0);
	const rows = page.locator('a.movement');
	await expect(rows).toHaveCount(6);
	await expect(rows.first().locator('.movement-carried')).toBeHidden();
	await page.getByRole('button', { name: 'Show details' }).click();
	await expect(rows.first().locator('.movement-carried')).toBeVisible();
	await page.getByRole('button', { name: 'Hide details' }).click();
	await rows.nth(1).click();
	const trail = page.locator('.trail');
	await expect(trail.locator('li')).toHaveText([
		'Doce Nos',
		'Mass',
		'Ordo Missæ',
		'Missa Catechumenórum'
	]);
	await expect(trail.locator('[aria-current=page]')).toHaveAttribute('lang', 'la');
	await expect(trail.getByRole('link', { name: 'Ordo Missæ' })).toHaveAttribute(
		'href',
		/\/ordo\?dies=2026-12-20/
	);
	await expect(page.locator('.reader-tabs')).toBeVisible();
	// The loading heading is replaced when the day's text arrives. Measure
	// the mark in the rendered Introit after its font has loaded.
	await expect(page.locator('.picker.day .states')).toContainText(M.en.dayInPlace);
	await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false');
	const proper = page.locator('#part-introitus .print-opening .part-head .mark');
	await expect(proper).toBeVisible();
	await page.evaluate(() => document.fonts.ready);
	expect(await proper.evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(80);
	await expect(trail.getByRole('link', { name: 'Mass', exact: true })).toHaveAttribute(
		'href',
		/\/en\?section=ordinarium$/
	);
	await page.locator('.rail-items').getByRole('button', { name: 'Mass', exact: true }).click();
	const menu = page.getByRole('dialog', { name: 'Mass', exact: true });
	await expect(menu.locator('a').first()).toHaveAttribute('href', /\/ordo\?dies=2026-12-20/);
	await expect(menu.getByRole('link', { name: 'Mass formularies' })).toHaveAttribute(
		'href',
		'/app/en/formularium'
	);
	await page.keyboard.press('Escape');
	await page.setViewportSize({ width: 375, height: 720 });
	await trail.getByRole('link', { name: 'Ordo Missæ' }).click();
	await expect(page.locator('a.movement')).toHaveCount(6);
	await expect(page).toHaveURL(/\/ordo\?dies=2026-12-20/);
});

test('prayers include both the litanies and the prayers for the dead', async ({ page }) => {
	await page.goto('/app/en/orationes/te-deum');
	const rail = page.locator('.rail-items');
	await expect(rail.locator('button')).toHaveText(['Prayers', 'Mass', 'Psalms', 'Bookmarks']);
	await rail.getByRole('button', { name: 'Prayers' }).click();
	const menu = page.getByRole('dialog', { name: 'Prayers' });
	await expect(menu.getByRole('heading', { name: /^for the dead$/i })).toBeVisible();
	await expect(menu.getByRole('heading', { name: /^litanies$/i })).toBeVisible();
	await menu.locator('a[href*="/defunctorum/"]').first().click();
	await expect(rail.getByRole('button', { name: 'Prayers' })).toHaveAttribute(
		'aria-current',
		'true'
	);
	await page.setViewportSize({ width: 375, height: 720 });
	await page.locator('.mobile-menu').click();
	const phone = page.getByRole('dialog', { name: 'Menu' });
	await expect(phone.locator('.sections [aria-pressed=true]')).toHaveText('Prayers');
	await expect(phone.locator('a[href*="/defunctorum/"][aria-current=page]')).toHaveCount(1);
});

test('selecting the current prayer or language dismisses the phone menu without reloading', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/app/en/orationes/ave-maria');
	const navigations: string[] = [];
	page.on('request', (request) => {
		if (request.isNavigationRequest()) navigations.push(request.url());
	});
	await page.locator('.mobile-menu').click();
	await page.locator('dialog a[aria-current=page]').click();
	await expect(page.getByRole('dialog')).toBeHidden();
	await page.locator('.menu button').click();
	await page.locator('.menu-row[lang=en]').click();
	await expect(page.locator('.menu ul')).toBeHidden();
	await expect(page.locator('h1')).toHaveText('Ave María');
	expect(navigations).toEqual([]);
});

test('Mass stays bilingual as the screen narrows and the jump list follows the day', async ({
	page
}) => {
	await page.goto('/app/en/ordo/canon?dies=2026-12-20');
	await setHelp(page, 2);
	const latin = page.locator('.verse').first();
	const translation = page.locator('.seg-extra .translation').first();
	for (const width of [1280, 768, 390]) {
		await page.setViewportSize({ width, height: 844 });
		const l = (await latin.boundingBox())!,
			t = (await translation.boundingBox())!;
		if (width > 650) {
			expect(t.x).toBeGreaterThan(l.x + l.width);
			expect(Math.abs(l.y - t.y)).toBeLessThan(3);
		} else {
			expect(t.y).toBeGreaterThanOrEqual(l.y + l.height);
			const word = (await latin.locator('.token').first().boundingBox())!;
			expect(t.x).toBeCloseTo(word.x, 0);
		}
	}
	await expect(page.locator('.who.yours').first()).toBeVisible();
	const number = latin.locator('.line-number');
	await number.click();
	await expect(number).toHaveAttribute('aria-pressed', 'true');
	await expect(page).toHaveURL(/[?&]s=praefatio-dialogus\./);
	await number.click();
	await expect(number).toHaveAttribute('aria-pressed', 'false');
	await page.locator('.order-button').click();
	await page.getByRole('dialog').getByRole('button', { name: 'Sanctus', exact: true }).click();
	await expect(page.locator('[data-part="sanctus"] .part-title')).toBeInViewport();
	await expect(page).toHaveURL(/dies=2026-12-20/);
});
