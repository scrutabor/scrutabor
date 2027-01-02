<script lang="ts">
	import { onMount } from 'svelte';
	import { catalogFor } from '$lib/catalog';
	import { startCatalog } from '$lib/start-catalog';
	import { radiogroupKeydown } from '$lib/radio-nav';
	import BookNav from '$lib/components/BookNav.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import DayPickerDialog from '$lib/components/DayPickerDialog.svelte';
	import { M, type Lang } from '$lib/i18n';
	import { isoDate } from '$lib/kalendarium';
	import { nextMass, ordoHref, type OrdoChoice } from '$lib/ordo-choice';
	import { dayById } from '$lib/proprium';
	import { openPage } from '$lib/page-navigation';
	import { bindProse } from '$lib/polish';
	import { pageUrl } from '$lib/url';

	let { data } = $props();
	const lang = $derived(data.lang as Lang);
	const msgs = $derived(M[lang]);
	const available = $derived(new Set(data.available as string[]));
	const shelves = $derived(startCatalog(catalogFor(available)));
	let mounted = $state(false);
	const canFilter = $derived(mounted && shelves.length > 1);
	let filters = $state<HTMLElement>();
	let selected = $state('');
	const active = $derived(shelves.find((s) => s.category === selected) ?? shelves[0]);
	const onFilterKey = radiogroupKeydown({
		options: () => shelves.map((s) => s.category),
		current: () => active.category,
		choose: (category) => (selected = category),
		group: () => filters
	});

	let book: ReturnType<typeof BookNav>;
	let bookmarks = $state<string[]>([]);
	let offlineFallback = $state(false);
	let today = $state('');
	let picker = $state(false);
	const choice = $derived(today ? nextMass(today) : null);
	const mass = $derived(choice?.mass ? dayById(choice.mass) : undefined);
	const date = $derived(choice?.date ?? today);
	const ordo = $derived('/app/' + lang + '/ordo');
	const startOrdo = $derived(
		choice ? ordoHref(ordo, choice) : today ? ordoHref(ordo, { date: today, mass: null }) : ordo
	);
	const dateLabel = $derived(
		date
			? new Intl.DateTimeFormat(lang === 'pl' ? 'pl-PL' : 'en-GB', {
					dateStyle: 'full'
				}).format(new Date(date + 'T12:00:00'))
			: ''
	);

	function openChoice(selected: OrdoChoice) {
		openPage(ordoHref(ordo, selected));
	}

	onMount(() => {
		mounted = true;
		// The service worker can return this page at an uncached reading address.
		const path = pageUrl().pathname.replace(/\/$/, '');
		offlineFallback = path !== `/app/${lang}` && path !== `/${lang}`;

		// Static copies have no local clock. Recheck on resume as mobile browsers
		// may suspend timers overnight, and schedule civil midnight even across DST.
		let timer: ReturnType<typeof setTimeout>;
		function refresh() {
			const now = new Date();
			today = isoDate(now);
			const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
			clearTimeout(timer);
			timer = setTimeout(refresh, midnight.getTime() - now.getTime());
		}
		refresh();
		window.addEventListener('pageshow', refresh);
		document.addEventListener('visibilitychange', refresh);
		return () => {
			clearTimeout(timer);
			window.removeEventListener('pageshow', refresh);
			document.removeEventListener('visibilitychange', refresh);
		};
	});

	const footerCopy = $derived(
		lang === 'pl'
			? bindProse({
					aria: 'Strony pomocnicze i informacje o wydaniu',
					grammar: 'Pojęcia, składnia i wymowa',
					bibliography: 'Źródła tekstów i przekładów',
					edition: 'O wydaniu',
					status: 'Wydanie robocze przed przeglądem eksperckim'
				})
			: {
					aria: 'Reference pages and edition information',
					grammar: 'Concepts, syntax, and pronunciation',
					bibliography: 'Sources for texts and translations',
					edition: 'About this edition',
					status: 'Working edition awaiting expert review'
				}
	);
</script>

{#snippet item(href: string, title: string, subtitle?: string)}
	<a class="entry" {href}>
		<span class="names"
			><span lang="la">{title}</span>
			{#if subtitle && subtitle !== title}<small>{subtitle}</small>{/if}
		</span>
		<Icon name="next" size={15} />
	</a>
{/snippet}

<svelte:window onpagehide={() => (picker = false)} />

<svelte:head>
	<title
		>Doce Nos — {msgs.tagline[0].toLowerCase() + msgs.tagline.slice(1).replace(/\.$/, '')}</title
	>
	<meta name="description" content={msgs.catalogDescription} />
</svelte:head>

<div class="page landing">
	<BookNav {lang} {startOrdo} bind:this={book} bind:items={bookmarks} />
	<main>
		{#if offlineFallback}
			<p class="offline-fallback" role="status">
				{lang === 'pl'
					? bindProse(
							'Ta strona jest niedostępna w zapisanej kopii. Odśwież ją po odzyskaniu połączenia.'
						)
					: 'This page is unavailable in the saved copy. Reload after reconnecting.'}
			</p>
		{/if}
		<header class="catalog-hero">
			{#if date}
				<button
					class="mass-date"
					type="button"
					aria-haspopup="dialog"
					aria-expanded={picker}
					aria-label={msgs.dayPicker.open + ' — ' + dateLabel}
					onclick={() => (picker = true)}
				>
					<Icon name="day" size={18} /><time datetime={date}>{dateLabel}</time><Icon
						name="down"
						size={15}
					/>
				</button>
			{/if}
			<h1>{mass?.title[lang] ?? 'Doce Nos'}</h1>
			{#if mass?.partial}<p class="availability">{msgs.dayPicker.partial}</p>
			{:else if today && !choice}<p class="availability">{msgs.dayPicker.dateOnly}</p>{/if}
			<div class="actions">
				<a class="flow" href={startOrdo}>
					<Icon name="lecta" size={19} /><span class="flow-title" lang="la">Ordo Missæ</span>
					<span class="sr-only">{msgs.ordoLead}</span>
				</a>
				<a class="formulary-catalog" href="/app/{lang}/formularium">
					<Icon name="day" size={18} />{msgs.dayPicker.catalogTitle}
				</a>
			</div>
		</header>

		{#if bookmarks.length}
			{#await import('$lib/bookmark-entries') then { bookmarkEntries }}
				{@const saved = bookmarkEntries(bookmarks, lang).slice(0, 3)}
				{#if saved.length}
					<section class="bookmarks">
						<div class="list-head">
							<h2><Icon name="bookmark" size={17} />{msgs.reader.bookmarks}</h2>
							<button
								class="all"
								type="button"
								aria-haspopup="dialog"
								aria-label={lang === 'pl' ? 'Wszystkie zakładki' : 'All bookmarks'}
								onclick={(event) => book.openSection('bookmarks', event.currentTarget)}
							>
								{lang === 'pl' ? 'Wszystkie' : 'All'}<Icon name="next" size={14} />
							</button>
						</div>
						<div class="entries">
							{#each saved as b (b.path)}
								{@render item(b.href, b.title, b.subtitle)}
							{/each}
						</div>
					</section>
				{/if}
			{:catch}
				<p role="status">{msgs.reader.failed}</p>
			{/await}
		{/if}

		<div class="catalog">
			<!-- Until the controls mount, every section is an ordinary list of links. -->
			{#if canFilter}
				<!-- svelte-ignore a11y_interactive_supports_focus -->
				<div
					class="filters"
					role="radiogroup"
					aria-label={msgs.reader.home}
					bind:this={filters}
					onkeydown={onFilterKey}
				>
					{#each shelves as section (section.category)}
						{@const label =
							section.category === 'ordinarium' ? msgs.reader.mass : section.label[lang]}
						<button
							type="button"
							role="radio"
							aria-checked={section === active}
							tabindex={section === active ? 0 : -1}
							onclick={() => (selected = section.category)}
						>
							{label[0].toUpperCase() + label.slice(1)}
						</button>
					{/each}
				</div>
			{/if}
			{#each shelves as section (section.category)}
				<section hidden={canFilter && section !== active}>
					<h2 class:sr-only={canFilter}>{section.label[lang]}</h2>
					{#each section.groups as group (group)}
						{#if group.label}<h3>{group.label[lang]}</h3>{/if}
						<div class="entries">
							{#each group.texts as t (t.category + '/' + t.slug)}
								{@render item(
									`/app/${lang}/${t.category}/${t.slug}`,
									t.title,
									t.localizedTitle[lang]
								)}
							{/each}
						</div>
					{/each}
				</section>
			{/each}
		</div>

		<div class="epigraph">
			{#if active?.category === 'psalmi'}
				<p class="motto" lang="la">
					{lang === 'pl' ? '„' : '“'}Da mihi intellectum, et scrutabor legem tuam, et custodiam
					illam in toto corde meo.”
				</p>
				<p class="motto-ref"><a href="/app/{lang}/psalmi/118-he?v=34">{msgs.psalmRef}</a></p>
			{:else}
				<p class="motto" lang="la">{lang === 'pl' ? '„' : '“'}Domine, doce nos orare.”</p>
				<p class="motto-ref">{msgs.mottoRef}</p>
			{/if}
		</div>

		<footer class="catalog-footer">
			<nav class="footer-links" aria-label={footerCopy.aria}>
				<a class="card footer-link" href="/app/{lang}/grammatica">
					<span class="card-title">{msgs.grammarPageTitle}</span>
					<span class="hung-note">{footerCopy.grammar}</span>
				</a>
				<a class="card footer-link" href="/app/{lang}/bibliographia">
					<span class="card-title">{msgs.bibliographyPageTitle}</span>
					<span class="hung-note">{footerCopy.bibliography}</span>
				</a>
			</nav>
			<!-- The colophon: which copy this is, and the way home. A book
			     names its edition and its printer on the colophon page, not on
			     every leaf — so it lives here, on the book's own front page,
			     and nowhere in the reading chrome. In the downloaded folder
			     the link opens the live site (see offline/shims/navigation):
			     "is there a new version" is a network question. -->
			<p class="working">
				<a href="/app/{lang}/editio">{footerCopy.edition} · {footerCopy.status}</a>
			</p>
			<p class="colophon">
				Doce Nos · {msgs.edition}&nbsp;v{data.version} · <a href="/{lang}">docenos.org</a>
			</p>
		</footer>
	</main>
</div>

{#if picker}
	<DayPickerDialog
		{lang}
		chosen={choice?.mass ?? ''}
		selectedDate={date}
		todayDate={today}
		onpick={openChoice}
		onclose={() => (picker = false)}
	/>
{/if}

<style>
	main {
		container: start / inline-size;
		overflow-wrap: anywhere;
	}
	a,
	button {
		color: inherit;
		text-decoration: none;
	}
	button,
	.formulary-catalog,
	.flow,
	h2 {
		display: inline-flex;
		align-items: center;
		gap: 9px;
	}
	button,
	.formulary-catalog {
		border: 0;
		background: none;
		color: var(--rubric);
		font: 500 min(0.875rem, 16px)/1.35 var(--ui);
		padding: 0;
		cursor: pointer;
		min-height: 44px;
	}
	button:hover,
	.formulary-catalog:hover,
	.working a:hover,
	.colophon a:hover,
	.motto-ref a:hover {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.offline-fallback,
	.availability {
		color: var(--rubric);
		margin: 0.4rem 0;
	}
	.mass-date {
		text-align: start;
	}
	time::first-letter {
		text-transform: uppercase;
	}
	h1 {
		font-size: clamp(2rem, 5.5cqi, 3rem);
		letter-spacing: -0.025em;
		line-height: 1.07;
		font-weight: 500;
		margin: 0.18rem 0 0;
		text-align: start;
		text-wrap: balance;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 2rem;
		align-items: center;
		margin-top: 1.45rem;
	}
	.flow {
		justify-content: center;
		padding: 0.54rem 1.15rem;
		min-height: 48px;
		color: var(--bg);
		background: var(--accent);
		border-radius: 6px;
		font-size: 1.32rem;
		font-weight: 500;
		line-height: 1.2;
		gap: 12px;
	}
	.flow:hover {
		background: var(--word-ink);
	}
	.entries,
	.footer-links {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		column-gap: 6cqi;
	}
	.catalog,
	.bookmarks {
		margin-top: clamp(1.45rem, 4cqi, 2.1rem);
	}
	.catalog .entry:only-child {
		grid-column: 1 / -1;
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		column-gap: clamp(0.7rem, 5cqi, 2.5rem);
		border-bottom: 1px solid var(--border);
		margin-bottom: -1px;
	}
	.filters button {
		position: relative;
		color: var(--ink-soft);
		justify-content: center;
		min-width: 44px;
	}
	.filters button:hover,
	.filters button[aria-checked='true'] {
		color: var(--rubric);
		text-decoration: none;
	}
	.filters button[aria-checked='true'] {
		font-weight: 620;
	}
	.filters button[aria-checked='true']::after {
		content: '';
		position: absolute;
		inset: auto 0 -1px;
		height: 2px;
		background: currentColor;
	}
	.list-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0 6px;
	}
	h2:not(.sr-only),
	h3 {
		color: var(--rubric);
		text-transform: uppercase;
		letter-spacing: 0.115em;
		font: 620 min(0.74rem, 14px)/1.35 var(--ui);
	}
	h2:not(.sr-only) {
		min-height: 44px;
		margin: 0;
	}
	h3 {
		display: flex;
		align-items: center;
		gap: 1em;
		margin: 1.4rem 0 0.2rem;
	}
	h3::after {
		content: '';
		flex: 1;
		height: 1px;
		background: var(--border);
	}
	h3 + .entries .entry:first-child {
		border-top: 0;
	}
	@container start (width > 32rem) {
		h3 + .entries .entry:nth-child(2) {
			border-top: 0;
		}
	}
	.all {
		color: var(--ink-soft);
		gap: 3px;
		font-size: min(0.81rem, 15px);
		min-width: 44px;
		justify-content: flex-end;
	}
	.entry {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 0.63rem 0;
		border-top: 1px solid var(--border);
		min-height: 4rem;
	}
	.names {
		display: flex;
		flex-direction: column;
		gap: 0.17rem;
		font:
			500 1.32rem/1.1 'EB Garamond Variable',
			Georgia,
			serif;
		letter-spacing: -0.01em;
	}
	small,
	.hung-note {
		color: var(--ink-soft);
		font: 400 0.82rem/1.3 var(--ui);
		letter-spacing: normal;
	}
	.entry :global(svg) {
		color: var(--ink-soft);
	}
	.entry:hover,
	.card:hover,
	.all:hover,
	.entry:hover :global(svg) {
		color: var(--rubric);
	}
	.epigraph {
		border-block: 1px solid var(--border);
		margin-top: 1.4rem;
		text-align: center;
		padding: 1.25rem 0;
	}
	.motto {
		margin: 0 auto;
		font-size: 1.1rem;
		line-height: 1.32;
		color: var(--ink-soft);
		text-wrap: balance;
	}
	.motto-ref {
		margin: 0.48rem 0 0;
		color: var(--rubric);
		font: 520 0.72rem/1.35 var(--ui);
		text-transform: uppercase;
		letter-spacing: 0.09em;
	}
	.card {
		background: none;
		border: 0;
		border-radius: 0;
		padding: 0.62rem 0;
		gap: 0.12rem 0.75rem;
		line-height: 1.18;
		align-items: baseline;
		min-height: 44px;
	}
	.card-title {
		font-size: 1.32rem;
		font-weight: 500;
	}
	.footer-link {
		flex-direction: column;
		gap: 0.24rem;
	}
	.footer-link .hung-note {
		margin: 0;
		text-align: start;
	}
	.catalog-footer {
		padding-top: 0.6rem;
	}
	.working,
	.colophon {
		color: var(--ink-soft);
		font: 400 0.75rem/1.4 var(--ui);
		text-align: center;
		text-wrap: balance;
		margin: 0.75rem 0 0;
	}
	.colophon {
		margin-top: 0.18rem;
	}
	@container start (max-width:32rem) {
		.entries,
		.footer-links {
			grid-template-columns: 1fr;
		}
		.filters {
			justify-content: space-between;
			column-gap: 0.5rem;
		}
		.catalog,
		.bookmarks {
			margin-top: 0.9rem;
		}
		.actions {
			gap: 0.15rem 1rem;
			margin-top: 1.12rem;
		}
		.entry {
			padding: 0.44rem 0;
			min-height: 3.05rem;
		}
		.card-title {
			font-size: 1.2rem;
		}
		.names {
			flex: 1;
			flex-direction: row;
			align-items: baseline;
			justify-content: space-between;
			flex-wrap: wrap;
			gap: 0.12rem 0.5rem;
			font-size: 1.2rem;
		}
		.names small {
			font-size: 0.78rem;
		}
		.epigraph {
			margin-top: 0.75rem;
			padding: 1rem 0;
		}
	}
	@container start (max-width:23rem) {
		.actions {
			display: grid;
			justify-items: stretch;
		}
		.formulary-catalog {
			justify-content: center;
		}
		h1 {
			font-size: min(2rem, 10cqi);
		}
	}
	@container start (max-width:18rem) {
		.flow {
			padding-inline: 10px;
			gap: 8px;
			font-size: min(1.32rem, 11cqi);
		}
		.filters button {
			font-size: 0.8rem;
		}
		.names {
			flex-direction: column;
			align-items: stretch;
		}
	}
	@container start (max-width:16rem) {
		.filters {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
