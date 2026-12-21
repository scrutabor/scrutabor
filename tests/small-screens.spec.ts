// Nothing may run off the screen, at any width the book is read at and
// any size it is set to.
//
// This exists because the two are MULTIPLIED, and a bug needs both to
// show: the reading-size setting scales every length in the app, so a row
// that fits a 320px phone at the default breaks at the largest size, and
// one that fits at the largest size breaks on a narrower phone. Nine of
// these were found in one sweep — the wordmark, the parts control twice,
// the folded rows of the ordo, the catalogue cards, the movement heads,
// the concordance rows, the mode control, the nav itself — and not one of
// them was visible at the size and width a developer happens to be using.
import { bare, expect, settled, test } from './fixtures';

// One of each SHAPE of page rather than one of each page: the failures
// are in the layouts, and the layouts repeat.
const PAGES = [
	'/app/pl', // the landing, and its wordmark
	'/app/pl/ordo', // an index of cards with notes hung right
	'/app/pl/ordo/canon', // the flow: folded rows, marks, the parts control
	'/app/pl/ordinarium/confiteor-sacerdotis', // the longest title in the book
	'/app/pl/ordinarium/credo', // the longest text
	'/app/pl/formularium/dominica-i-adventus', // a complete Mass in one document
	'/app/pl/lemma?l=mater', // a concordance
	'/app/pl/grammatica', // a card index
	'/app/pl/grammatica/nominativus', // the longest three-level breadcrumb
	'/app/pl/grammatica/pronuntiatio', // a prose page with tables
	'/app/en/ordo', // the same shapes with English words in them
	'/app/en/ordinarium/credo'
];

// Phones at both ends, and the tablet widths where a two-column idea would
// first be tempting and a control first has room to spread.
const WIDTHS = [320, 390, 768, 1024];
const SIZES = ['normal', 'larger', 'largest'];

// Give each reading size its own case so a slow folder-edition run can
// finish all the measurements. Each case uses a fresh navigation at every
// width and sets the reading size once for the fixture's storage context.
for (const size of SIZES) {
	bare(`nothing runs off the screen at ${size} text size`, async ({ page }) => {
		test.setTimeout(180_000);
		const damage: string[] = [];
		await page.goto('/app/pl');
		await page.evaluate((s) => localStorage.setItem('scrutabor-reading', s), size);
		for (const width of WIDTHS) {
			await page.setViewportSize({ width, height: 760 });
			for (const url of PAGES) {
				await test.step(`${url} at ${width}px/${size}`, () => page.goto(url));
				await expect(page.locator('html')).toHaveAttribute('data-reading', size);
				await expect(page.locator('main')).toBeVisible();
				await page.evaluate(() => document.fonts.ready);
				const bad = await page.evaluate(() => {
					const vw = document.documentElement.clientWidth;
					const over = document.documentElement.scrollWidth - vw;
					if (over <= 0) return null;
					const blame: string[] = [];
					for (const el of document.querySelectorAll('body *')) {
						const r = el.getBoundingClientRect();
						const inner = el.scrollWidth - el.clientWidth;
						if ((r.right > vw + 0.5 || inner > 1) && r.width > 4 && el.clientWidth > 4)
							blame.push(
								el.tagName.toLowerCase() + '.' + (el.className || '').toString().split(' ')[0]
							);
					}
					return { over, blame: [...new Set(blame)].slice(-3) };
				});
				if (bad)
					damage.push(`${url} at ${width}px/${size}: +${bad.over}px [${bad.blame.join(', ')}]`);
			}
		}
		expect(damage, `the page scrolls sideways:\n  ${damage.join('\n  ')}`).toEqual([]);
	});
}

test(
	'every menu opens onto the screen, not off the edge of it',
	{ tag: '@commit' },
	async ({ page }) => {
		// A list hung off the END of its pill, which is right until the nav
		// wraps and the pill is near the left edge — measured at -93px, its
		// first letters cut off. Left-anchoring only moves the problem to the
		// last pill, so the list is placed against the viewport. Document
		// overflow does not catch this: content clipped off the LEFT edge does
		// not extend scrollWidth, which is why the sweep above ran clean while
		// the language menu was visibly cut in half.
		const damage: string[] = [];
		for (const size of SIZES) {
			await page.goto('/app/pl/ordo');
			await page.evaluate((s) => localStorage.setItem('scrutabor-reading', s), size);
			for (const width of [...WIDTHS, 1200]) {
				await page.setViewportSize({ width, height: 760 });
				// same as above: the size is already stored, so this is one load
				// and the fixture's goto has waited for it
				await page.goto('/app/pl/ordo');
				for (const name of ['wybór języka', 'Ustawienia czytania']) {
					await page.getByRole('button', { name: new RegExp(name) }).click();
					const box = await page.evaluate(() => {
						const r = document
							.querySelector('dialog.preferences[open], .menu ul')!
							.getBoundingClientRect();
						return { left: r.left, right: r.right, vw: document.documentElement.clientWidth };
					});
					if (box.left < -0.5 || box.right > box.vw + 0.5)
						damage.push(
							`${name} at ${width}px/${size}: ${Math.round(box.left)}…${Math.round(box.right)} of ${box.vw}`
						);
					await page.keyboard.press('Escape');
				}
			}
		}
		expect(damage, `a menu opened off the screen:\n  ${damage.join('\n  ')}`).toEqual([]);
	}
);

test('search results and their longest familiar titles stay inside a phone', async ({ page }) => {
	const damage: string[] = [];
	for (const size of SIZES) {
		await page.goto('/app/pl/search');
		await page.evaluate((value) => localStorage.setItem('scrutabor-reading', value), size);
		for (const width of [320, 375, 390]) {
			await page.setViewportSize({ width, height: 800 });
			await page.goto('/app/pl/search');
			await page.getByRole('searchbox').fill('Najświętsza Panmo');
			await expect(page.locator('.search-page #search-titles + ul')).toContainText(
				'Pomnij, o Najświętsza Panno Maryjo'
			);
			const overflow = await page.locator('.search-page').evaluate((element) => {
				const rect = element.getBoundingClientRect();
				return {
					left: rect.left,
					right: rect.right - document.documentElement.clientWidth,
					inside: element.scrollWidth - element.clientWidth
				};
			});
			if (overflow.left < -0.5 || overflow.right > 0.5 || overflow.inside > 1) {
				damage.push(`${width}px/${size}: ${JSON.stringify(overflow)}`);
			}
		}
	}
	expect(damage, `search runs off the phone:\n  ${damage.join('\n  ')}`).toEqual([]);
});

test(
	'a wide screen keeps every control in its unstacked form',
	{ tag: '@commit' },
	async ({ page }) => {
		// The other half of the sweep, and the half that was missing. Three
		// controls now rearrange themselves when the room runs out, and a
		// rearrangement that fires when it should not is just as wrong as one
		// that does not fire when it should — `container-type: inline-size`
		// applies `contain: inline-size`, so a control sized BY its contents
		// collapses to nothing and every container query matches. That shipped:
		// the parts control stacked on an 1800px screen.
		for (const [width, size] of [
			[1800, 'normal'],
			[1200, 'largest'],
			[1024, 'larger']
		] as const) {
			await page.setViewportSize({ width, height: 900 });
			await page.goto('/app/pl/ordo/praeparatio');
			await page.evaluate((s) => localStorage.setItem('scrutabor-reading', s), size);
			await page.reload();
			await settled(page);
			const shape = await page.evaluate(() => {
				const rows = (sel: string) =>
					new Set(
						[...document.querySelectorAll(sel)].map((e) =>
							Math.round(e.getBoundingClientRect().top)
						)
					).size;
				return {
					partRows: rows('.mass-tools .picker-trigger'),
					labelLines: document.querySelector('.picker .picker-trigger')!.getClientRects().length,
					modeRows: rows('.help .option')
				};
			});
			const at = `${width}px/${size}`;
			expect(shape.partRows, `${at}: the parts control stacked with room to spare`).toBe(1);
			expect(shape.labelLines, `${at}: its label wrapped with room to spare`).toBe(1);
			expect(shape.modeRows, `${at}: the mode words wrapped with room to spare`).toBe(1);
		}

		// The index uses the same desktop pickers as the movement.
		await page.setViewportSize({ width: 1200, height: 900 });
		await page.goto('/app/pl/ordo');
		const top = await page
			.locator('.picker-trigger:visible')
			.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top));
		expect(top).toHaveLength(2);
		expect(top[0]).toBeCloseTo(top[1], 0);
	}
);
test(
	'on a phone the three reading modes fit on one row below the title',
	{ tag: '@commit' },
	async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto('/app/pl/orationes/ave-maria');
		const rects = await page
			.locator('.help .option')
			.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect()));
		expect(rects).toHaveLength(3);
		for (const [i, r] of rects.entries()) {
			expect(r.top).toBe(rects[0].top);
			expect(r.height).toBeGreaterThanOrEqual(44);
			if (i > 0) expect(r.left).toBeGreaterThan(rects[i - 1].right);
		}
	}
);

test(
	'each Mass option stays within its slot and changing roles keeps the menu aligned',
	{ tag: '@commit' },
	async ({ page }) => {
		for (const [width, size] of [
			[1280, 'normal'],
			[390, 'largest']
		] as const) {
			await page.setViewportSize({ width, height: 900 });
			await page.goto('/app/pl/ordo/praeparatio');
			await page.evaluate((s) => localStorage.setItem('scrutabor-reading', s), size);
			await page.reload();
			await settled(page);
			const opener = page.locator(
				width === 390 ? '.mass-settings' : '.picker[data-kind=role] .picker-trigger'
			);
			await opener.click();
			const options = page.locator('.picker[data-kind=role] .option:visible');
			await expect(options).toHaveCount(3);
			const slots = () =>
				options.evaluateAll((nodes) =>
					nodes.map((node) => {
						const button = node.getBoundingClientRect();
						const label = node.querySelector('.real')!.getBoundingClientRect();
						return {
							inside:
								label.left >= button.left - 0.5 &&
								label.right <= button.right + 0.5 &&
								label.bottom <= button.bottom + 0.5,
							width: button.width,
							x: button.x
						};
					})
				);
			const before = await slots();
			expect(before.every((slot) => slot.inside)).toBe(true);
			await options.last().click();
			if (width !== 390) await opener.click();
			const after = await slots();
			expect(after.every((slot) => slot.inside)).toBe(true);
			expect(after.map((slot) => slot.width)).toEqual(before.map((slot) => slot.width));
			if (width === 390) expect(after.map((slot) => slot.x)).toEqual(before.map((slot) => slot.x));
		}
	}
);

test('a heading stands across the list it names, not beside the first of it', async ({ page }) => {
	// The lists that stand in two columns above 85rem hold their own
	// heading, and a multi-column flow has no idea it is a heading: it laid
	// "w tekstach" at the head of column one and put the first occurrence of
	// column two level with it, so the two read as a pair (owner,
	// 2026-08-07). column-span lifts it out of the flow.
	//
	// Asserted at BOTH widths, because the fault only exists in the
	// two-column form and a rule that stopped applying there would
	// otherwise still pass on a phone.
	for (const width of [390, 1500]) {
		await page.setViewportSize({ width, height: 900 });
		for (const url of ['/app/pl/lemma?l=meus', '/app/pl/grammatica/nominativus']) {
			await page.goto(url);
			await expect(page.locator('.in-two')).toBeVisible();
			const shape = await page.evaluate(() => {
				const list = document.querySelector('.in-two')!;
				const h2 = list.querySelector(':scope > h2')!;
				const head = h2.getBoundingClientRect();
				const rows = [...list.children]
					.filter((e) => e !== h2 && e.getBoundingClientRect().height)
					.map((e) => e.getBoundingClientRect());
				return {
					rows: rows.length,
					cols: new Set(rows.map((r) => Math.round(r.left))).size,
					// the heading is as wide as the whole list, not one column
					spans: head.width > list.getBoundingClientRect().width - 1,
					beside: rows.filter((r) => r.top < head.bottom - 0.5).length
				};
			});
			const at = `${url} at ${width}px`;
			expect(shape.rows, `${at}: nothing in the list to arrange`).toBeGreaterThan(1);
			expect(shape.beside, `${at}: a row sits level with the heading`).toBe(0);
			expect(shape.spans, `${at}: the heading is only as wide as one column`).toBe(true);
			expect(shape.cols, `${at}: expected ${width < 1360 ? 'one column' : 'two'}`).toBe(
				width < 1360 ? 1 : 2
			);
		}
	}
});
