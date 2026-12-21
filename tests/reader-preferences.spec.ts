import { test, expect, setHelp, settled } from './fixtures';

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
test('Library holds global search and saved readings on the phone', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 720 });
	await page.goto('/app/en/orationes/signum-crucis');
	await expect(page.locator('.book-top .search-trigger')).toHaveCount(0);
	await expect(page.locator('.book-rail')).toBeHidden();
	await page.getByRole('button', { name: 'Bookmark this reading' }).click();
	await page.goto('/app/en/ordo');
	await page.locator('.mobile-library').click();
	const library = page.getByRole('dialog', { name: 'Library' });
	await expect(library.locator('.search-trigger')).toBeVisible();
	await library.getByText('Bookmarks', { exact: true }).click();
	await library.getByRole('link', { name: /Signum crucis/ }).click();
	await expect(page.locator('h1')).toHaveText('Signum crucis');
	await expect(page.locator('.save')).toHaveAttribute('aria-pressed', 'true');
	await page.locator('.save').click();
	await expect(page.locator('.save')).toHaveAttribute('aria-pressed', 'false');
	await page.locator('.mobile-library').click();
	await library.locator('.search-trigger').click();
	await expect(page.getByRole('searchbox')).toBeFocused();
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
