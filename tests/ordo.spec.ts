// The flow view: the Mass in order, for a reader following it in the pew.
import {
	setMassOption,
	setHelp,
	atRoute,
	bare as bareTest,
	expect,
	settled,
	test
} from './fixtures';
import { ORDO } from '../src/lib/ordo';

test(
	'the ordo is a map of six movements, walked in order',
	{ tag: '@commit' },
	async ({ page }) => {
		await page.addInitScript(() => localStorage.setItem('scrutabor-mass-form', 'lecta'));
		await page.goto('/app/pl/ordo?missa=none');
		await expect(page.locator('h1')).toHaveText('Ordo Missæ');
		const movements = page.locator('.movement');
		await expect(movements).toHaveCount(6);
		await expect(movements.first()).toContainText('Præparátio');
		await expect(movements.last()).toContainText('Conclúsio');
		const catalog = page.getByRole('link', { name: 'Formularze Mszy', exact: true });
		await expect(catalog).toHaveAttribute('href', '/app/pl/formularium');
		await expect(catalog).toHaveText('Formularze Mszy');
		const last = (await movements.last().boundingBox())!;
		expect((await catalog.boundingBox())!.y).toBeGreaterThan(last.y + last.height);

		// the Mass opens at the foot of the altar…
		await movements.first().click();
		await expect(page).toHaveURL(atRoute('/app/pl/ordo/praeparatio'));
		await expect(page.locator('.part-title').first()).toContainText('Introíbo');

		// …and the pager walks the movements to the end, where the prayers
		// after low Mass close it
		for (const id of ['catechumenorum', 'offertorium', 'canon', 'communio', 'conclusio']) {
			await page.locator('.pager-next').click();
			await expect(page).toHaveURL(atRoute(`/app/pl/ordo/${id}`));
		}
		// the last of the five prayers of Leo XIII, which the conclusion now
		// lists one by one instead of describing as a block still to come
		await expect(page.locator('.part-title').last()).toContainText('Cor Iesu sacratíssimum');
		await expect(page.locator('.pager-next')).toHaveCount(0);

		// Every ordinary part appears on exactly one movement page — under
		// its own heading when it is shown, or as a row in the list of what the
		// reader is not saying. Vigil-only Lauds is absent from ordinary-only Ordo.
		const entries = ORDO.flatMap((m) => m.entries);
		expect(entries.filter((entry) => entry.onlyWhenPresent).map((entry) => entry.id)).toEqual([
			'laudes'
		]);
		let parts = 0;
		for (const m of ORDO) {
			await page.goto(`/app/pl/ordo/${m.id}?missa=none`);
			await expect(
				page.locator('.part-title, .unfold-title').filter({ hasText: /^Laudes$/ })
			).toHaveCount(0);
			parts += await page.locator('.part-title, .unfold-title').count();
		}
		expect(parts).toBe(entries.filter((entry) => !entry.onlyWhenPresent).length);
		await page.goto('/app/pl/ordo/catechumenorum?missa=none');

		// the texts this edition carries are inlined in full (read at the bare
		// step, where the interlinear glosses do not interleave with the Latin)
		await page.goto('/app/pl/ordo/praeparatio?missa=none');
		await setHelp(page, 0);
		// two Confiteors stand here now; this is the ministers', the one the
		// faithful say
		const confiteor = page.locator('.part', { hasText: 'Confíteor (Ministrórum)' }).first();
		await expect(confiteor.locator('.verse').first()).toContainText('Confíteor Deo omnipoténti');
		// …and their titles lead to the study page
		await expect(confiteor.locator('a.part-title')).toHaveAttribute(
			'href',
			'/app/pl/ordinarium/confiteor'
		);

		// every text this edition carries appears in the flow, on its movement
		for (const [slug, movement] of [
			['confiteor', 'praeparatio'],
			['kyrie', 'catechumenorum'],
			['gloria', 'catechumenorum'],
			['deo-gratias-epistolae', 'catechumenorum'],
			['laus-tibi-christe', 'catechumenorum'],
			['credo', 'catechumenorum'],
			['sanctus', 'canon'],
			['agnus-dei', 'communio']
		]) {
			await page.goto(`/app/pl/ordo/${movement}?missa=none`);
			await expect(page.locator(`.part a[href="/app/pl/ordinarium/${slug}"]`)).toHaveCount(1);
		}
		await page.goto('/app/pl/ordo/catechumenorum?missa=none');

		// the day's own texts are marked where they fall
		await expect(page.locator('.mark', { hasText: 'z formularza dnia' }).first()).toBeVisible();

		// A part still to come is marked too, and shows no text of its own.
		// There are none left: the last of them was the block of prayers after
		// low Mass, and with the collect and Cor Iesu sacratíssimum in, every
		// FIXED text the spine names is carried. So the check is on the
		// mechanism rather than on a particular gap, and it comes back the day
		// the spine names something new.
		const remaining = ORDO.find((m) => m.entries.some((e) => e.kind === 'pending'));
		if (remaining) {
			await page.goto(`/app/pl/ordo/${remaining.id}?missa=none`);
			await expect(
				page.locator('.mark', { hasText: 'jeszcze nie w tym wydaniu' }).first()
			).toBeVisible();
			const pending = page
				.locator('.part')
				.filter({ has: page.locator('.mark') })
				.first();
			await expect(pending.locator('.verse')).toHaveCount(0);
		} else {
			// what remains unshown is the proper of the day, and only that
			const kinds = new Set(ORDO.flatMap((m) => m.entries).map((e) => e.kind));
			expect([...kinds].sort()).toEqual(['proper', 'text']);
		}
	}
);

test(
	'a word in the flow opens its analysis, wherever it stands',
	{ tag: '@commit' },
	async ({ page }) => {
		await page.goto('/app/pl/ordo/communio?dies=2026-12-25&missa=nativitas-domini-in-nocte');
		// a word from the LAST inlined text, to prove every text is wired
		const agnus = page.locator('[id="agnus-dei.w001"]');
		await agnus.click();
		const panel = page.locator('aside');
		await expect(panel.locator('.form')).toHaveText('Agnus');
		await expect(panel.locator('.head a')).toHaveAttribute('href', '/app/pl/lemma?l=agnus');

		// the deep link addresses text and word together, and survives a reload
		// (a dot is unreserved in a URL, so it makes the round trip unencoded)
		await expect(page).toHaveURL(
			/\?dies=2026-12-25&missa=nativitas-domini-in-nocte&w=agnus-dei\.w001$/
		);
		await page.reload();
		await expect(page.locator('aside .form')).toHaveText('Agnus');

		// escape closes it, as everywhere else
		await page.keyboard.press('Escape');
		await expect(panel).toHaveCount(0);
		await expect(page).toHaveURL(/\?dies=2026-12-25&missa=nativitas-domini-in-nocte$/);
	}
);

test(
	'a deep link into the flow lands on its word, not on the ribbon',
	{ tag: '@commit' },
	async ({ page }) => {
		// leave a ribbon somewhere far from the target
		await page.goto('/app/pl/ordo/catechumenorum');
		await page.evaluate(() => window.scrollTo(0, 3000));
		await page.waitForTimeout(1500);

		await page.goto('/app/pl/ordo/catechumenorum?w=kyrie.w002');
		await expect(page.locator('aside .form')).toHaveText('eléison');
		await expect
			.poll(() =>
				page.evaluate(() => {
					const r = document.getElementById('kyrie.w002')?.getBoundingClientRect();
					return !!r && r.top >= 0 && r.bottom <= window.innerHeight;
				})
			)
			.toBe(true);
	}
);

test('the flow and the reading page number their words apart', async ({ page }) => {
	await page.goto('/app/pl/ordo/catechumenorum');
	// same corpus id in five texts, five distinct DOM ids — no collisions
	const first = await page.locator('.part-text .word').first().getAttribute('id');
	expect(first).toMatch(/^[a-z-]+\.w\d{3,}$/);
	const ids = await page.locator('.part-text .word').evaluateAll((els) => els.map((e) => e.id));
	expect(new Set(ids).size).toBe(ids.length);
	// the reading page keeps the bare corpus id, so its deep links are unchanged
	await page.goto('/app/pl/ordinarium/credo');
	expect(await page.locator('.word').first().getAttribute('id')).toBe('w001');
});

test('the reading modes govern the whole flow', { tag: '@commit' }, async ({ page }) => {
	await page.goto('/app/en/ordo/catechumenorum');

	// default (words): interlinear glosses and the what-happens lines
	await expect(page.locator('.part-text rt').first()).toBeVisible();
	await expect(page.locator('.part-note').first()).toBeVisible();
	await expect(page.locator('.translation')).toHaveCount(0);

	// łacina strips the glosses alone: the what-happens lines are the
	// book's own layer and stand in every mode (owner, 2026-08-21)
	await setHelp(page, 0);
	await expect(page.locator('.part-text rt')).toHaveCount(0);
	await expect(page.locator('.part-note').first()).toBeVisible();

	await setHelp(page, 2);
	await expect(page.locator('.translation').first()).toBeVisible();
	// przekład is the bilingual view: the interlinear yields to it
	await expect(page.locator('.part-text rt')).toHaveCount(0);
});

test('the landing separates following the Mass from opening a text', async ({ page }) => {
	await page.goto('/app/en');
	const flow = page.locator('a.flow');
	await expect(flow).toContainText('Ordo Missæ');
	// it says which order of Mass this is — the edition, by name and year
	await expect(flow).toContainText('The order of Mass in the Roman Missal of 1962');

	// it stands above the catalog and outside it: no card links to the flow
	const firstSection = page.locator('main section').first();
	expect(
		await flow.evaluate(
			(el, section) => !!(el.compareDocumentPosition(section!) & Node.DOCUMENT_POSITION_FOLLOWING),
			await firstSection.elementHandle()
		)
	).toBe(true);
	await expect(page.locator('.cards a[href$="/ordo"]')).toHaveCount(0);

	await flow.click();
	await expect(page).toHaveURL(atRoute('/app/en/ordo'));
});

bareTest(
	'every prayer the Ordo links to is actually built',
	async ({ page, request }, testInfo) => {
		// This is a corpus-sized sweep, so its budget must grow with the Ordo rather
		// than silently becoming a ceiling on how many parts the book may contain.
		testInfo.setTimeout(
			Math.max(testInfo.timeout, 30_000 + ORDO.flatMap((m) => m.entries).length * 1_000)
		);
		// The prerender list was the CATALOGUE, which orders the shelf but is
		// not the list of what exists: 27 texts — the whole Canon among them —
		// were linked from the Ordo and never built, so on the static site
		// those titles led to a 404 while the dev server served them happily.
		// A route that is linked has to be built, and the only way to know is
		// to follow the links.
		// as the celebrant, so nothing is folded and every part shows its title
		// as the link it is
		await page.addInitScript(() => localStorage.setItem('scrutabor-role', 'sacerdos'));
		const seen = new Set<string>();
		for (const m of ORDO) {
			await page.goto(`/app/pl/ordo/${m.id}?missa=none`);
			const hrefs = await page.evaluate(() =>
				[...document.querySelectorAll('a.part-title')].map((a) => a.getAttribute('href')!)
			);
			for (const href of hrefs) seen.add(href);
		}
		expect(seen.size, 'the Ordo links to its texts').toBeGreaterThan(30);
		// Seasonal omission must not shrink this fixed-Ordinary route inventory.
		for (const slug of ['gloria', 'credo']) {
			expect(seen.has(`/app/pl/ordinarium/${slug}`)).toBe(true);
		}

		const missing: string[] = [];
		for (const href of seen) {
			if (testInfo.project.name === 'offline') {
				// The downloaded edition is one file whose routes live behind its
				// hash, so there is no HTTP response to inspect. Walk each route
				// through the same router a reader uses and reject its 404 frame.
				await page.goto(href);
				if (await page.locator('.errorpage .status').count()) missing.push(`${href} → 404`);
			} else {
				const res = await request.get(href);
				if (!res.ok()) missing.push(`${href} → ${res.status()}`);
			}
		}
		expect(missing).toEqual([]);
	}
);

test('the narrative names the priest rather than calling him "he"', async ({ page }) => {
	// A prayer book's rubrics name him, and a reader lands in the MIDDLE of
	// this book constantly — every part is its own block and the Ordo jumps
	// between them — so a sentence beginning "He goes on silently" has no
	// antecedent anywhere in view. The corpus lints its own narratives; this
	// covers the spine's notes, which are the app's prose, and catches a
	// corpus fix that was made but never vendored.
	const offenders: string[] = [];
	for (const m of ORDO) {
		await page.goto(`/app/en/ordo/${m.id}`);
		offenders.push(
			...(await page.evaluate(() =>
				[...document.querySelectorAll('.part-note, .unfold-what, .rubric-narrative')]
					.flatMap((el) => (el.textContent ?? '').split(/(?<=[.;])\s+/))
					.filter(
						(s) =>
							/^\W*(He|His)\b/.test(s) ||
							/^\W*(Then|Now|Meanwhile|Here|Next|Again|Afterwards?)\b[^.]{0,24}\bhe\b/.test(s)
					)
					.map((s) => s.slice(0, 60))
			))
		);
	}
	expect(offenders).toEqual([]);
});

test('arrow keys page the Ordo, where a reader is walking the Mass', async ({ page }) => {
	// The individual prayers had this and the flow did not, which is
	// backwards: the Ordo is exactly where the next movement is wanted
	// without reaching for the pager (owner, 2026-08-09).
	await page.goto('/app/pl/ordo/canon');
	await page.keyboard.press('ArrowRight');
	await expect(page).toHaveURL(atRoute('ordo/communio'));

	// Offline the book is file:// and every move is a fresh document, so
	// the next key has to wait for the new page to be hydrated — rendered
	// is not enough, the handler arrives with hydration.
	await settled(page);
	await page.keyboard.press('ArrowLeft');
	await expect(page).toHaveURL(atRoute('ordo/canon'));

	// and a modifier still belongs to the browser, not to the page
	await settled(page);
	const here = page.url();
	await page.keyboard.press('Alt+ArrowRight');
	await expect(page).toHaveURL(here);

	// A word is a <button>, and refusing the arrows to every button took
	// them from the text itself: tap a word in the Canon to read it and the
	// walk through the Mass stopped (owner, 2026-08-09). The role picker
	// keeps its own arrows by role, which is what the handler now asks.
	await settled(page);
	await page.locator('button.word').first().click();
	await expect(page.locator('aside .form')).toBeVisible();
	await page.keyboard.press('ArrowRight');
	await expect(page, 'a selected word does not stop the walk').toHaveURL(atRoute('ordo/communio'));
});

test('an opened aside says it is one, and can be shut again', async ({ page }) => {
	// Folded parts opened INLINE with nothing to mark them as an aside and
	// no way back — the reader could reveal the whole silent Canon and not
	// get their own page back (owner, 2026-08-09).
	await page.goto('/app/pl/ordo/canon');
	const folded = page.locator('.part.folded');
	const before = await folded.count();
	expect(before, 'the pew view folds the silent prayers').toBeGreaterThan(0);

	await page.locator('.unfold').first().click();
	const revealed = page.locator('.part.revealed').first();
	await expect(revealed).toBeVisible();
	await expect(revealed.locator('.aside-mark')).toHaveText('modlitwa kapłana');
	// The print opening and continuation both remain visible on screen.
	await expect(revealed.locator('.part-text')).toHaveCount(2);
	for (const block of await revealed.locator('.part-text').all()) {
		await expect(block).toBeVisible();
	}

	await revealed.locator('.refold').click();
	await expect(page.locator('.part.revealed')).toHaveCount(0);
	await expect(page.locator('.part.folded')).toHaveCount(before);
});

test('the Ordo discloses only bibliography evidence accepted for that text', async ({ page }) => {
	await page.goto('/app/pl/ordo/canon?missa=none');
	await setHelp(page, 2);
	const teIgitur = page.locator('.part', { hasText: 'Te ígitur' });
	await teIgitur.locator('.unfold').click();
	// The print opening and continuation both remain visible on screen.
	await expect(teIgitur.locator('.part-text')).toHaveCount(2);
	for (const block of await teIgitur.locator('.part-text').all()) {
		await expect(block).toBeVisible();
	}
	await expect(teIgitur.locator('.translation-sources')).toHaveCount(0);
	await expect(teIgitur).not.toContainText('Powściągliwość i Praca');

	await page.goto('/app/pl/ordo/catechumenorum?missa=none');
	await setHelp(page, 2);
	const gloria = page.locator('.part', {
		has: page.locator('a.part-title[href="/app/pl/ordinarium/gloria"]')
	});
	const sources = gloria.locator('.translation-sources details.source-notes');
	await expect(sources).toHaveCount(1);
	await sources.locator('summary').click();
	await expect(sources).toContainText('Pamiątka Missyi dla ludu katolickiego');
});

test('the reader is told which lines are theirs, and at which Mass', async ({ page }) => {
	// The Missale gives every response at low Mass to the minister and says
	// nothing about the people, so the label read ministrant over lines a
	// congregation was about to say (owner, 2026-08-09). The corpus now
	// carries the 1958 instruction's own attributions, and they differ by
	// the KIND of Mass: the prayers at the foot of the altar are the
	// server's dialogue with the priest at a sung Mass, and the people's
	// second-degree part at a low one.
	await page.goto('/app/pl/ordo/praeparatio');
	await settled(page);
	const names = () => page.locator('.who-name');

	// sung is the default (owner, 2026-08-10): where the traditional rite is
	// celebrated at all it is usually the Sunday Mass, and n. 26 asks that
	// the Sunday parish Mass be sung
	await expect(page.locator('.picker .picker-trigger', { hasText: 'śpiewana' })).toBeVisible();
	await expect(names().filter({ hasText: 'usługujący' }).first()).toBeVisible();

	// The guide beside the servers’ confession must agree with the sung-Mass labels.
	const confessionNote = page.locator('[data-part="confiteor"] .part-note').first();
	await expect(confessionNote).toContainText('Usługujący odmawiają Confíteor');
	await expect(confessionNote).not.toContainText('i wierni');

	// at a low Mass the same lines are the faithful's, by n. 31 b
	await setMassOption(page, 'mass', 'cicha');
	await expect(names().filter({ hasText: 'usługujący i wierni' }).first()).toBeVisible();

	// and a server still sees the rubrical speaker, which is what he needs
	await setMassOption(page, 'role', 'usługujący');
	await expect(names().filter({ hasText: 'usługujący' }).first()).toBeVisible();
});

test('the responses everyone makes are marked as such', { tag: '@commit' }, async ({ page }) => {
	// A newcomer's question is not which lines they MAY say but which ones
	// everybody is about to. That is the first degree of the instruction —
	// nn. 25 a and 31 a — and nothing else carries the mark.
	await page.goto('/app/pl/ordo/canon');
	await settled(page);
	const everyone = page.locator('.who-all');
	await expect(everyone.first()).toBeVisible();
	await expect(everyone.first()).toHaveText('odpowiadają wszyscy');
	const objectiveNotices = await everyone.count();

	// The role setting changes which lines are emphasized as the reader's own.
	// It cannot erase the objective fact that the congregation answers here.
	await setMassOption(page, 'role', 'kapłan');
	await expect(everyone).toHaveCount(objectiveNotices);
});

test('the responses after the readings follow the sourced participation lists', async ({
	page
}) => {
	// Active attribution requires selected readings, not Ordinary-only reference text.
	await page.goto('/app/pl/ordo/catechumenorum?dies=2026-04-26');
	await settled(page);
	const deo = page.locator('.part', { hasText: 'Deo grátias' });
	const laus = page.locator('.part', { hasText: 'Laus tibi, Christe' });

	// DMS 25 a lists sung-response formulas, not every occurrence of those words: the edition
	// withholds the sung grant at both responses after the readings. Silence in that list must
	// not be promoted to an attribution. Each response first shows its settled actor, so the
	// absence below is read from the rendered line, not from a page still confirming its day.
	await expect(deo.locator('.who-name')).toHaveText('usługujący');
	await expect(laus.locator('.who-name')).toHaveText('usługujący');
	await expect(deo.locator('.who-all')).toHaveCount(0);
	await expect(laus.locator('.who-all')).toHaveCount(0);

	// DMS 31 a names both among the first-degree responses at low Mass.
	await setMassOption(page, 'mass', 'cicha');
	await expect(deo.locator('.who-all')).toHaveText('odpowiadają wszyscy');
	await expect(laus.locator('.who-all')).toHaveText('odpowiadają wszyscy');
});
