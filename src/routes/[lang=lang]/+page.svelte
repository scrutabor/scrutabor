<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import Brand from '$lib/components/Brand.svelte';
	import HelpLevels, { initialHelp } from '$lib/components/HelpLevels.svelte';
	import SurfaceNav from '$lib/components/SurfaceNav.svelte';
	import TextBody from '$lib/components/TextBody.svelte';
	import WordPanel from '$lib/components/WordPanel.svelte';
	import { M, type Lang } from '$lib/i18n';
	import { bindProse } from '$lib/polish';
	import { constructionForWord } from '$lib/word-construction';

	let { data } = $props();
	const lang = $derived(data.lang as Lang);

	const doc = $derived(data.specimen?.doc ?? null);
	const gloss = $derived(data.specimen?.gloss ?? null);

	// The same three reading modes as every reading page; the control
	// itself restores the reader's stored choice on mount.
	let helpLevel = $state(initialHelp());

	// On the landing page a tap updates the inline panel without changing history.
	let chosen = $state<string>();
	const selected = $derived(
		chosen ?? (data.specimen?.motto ? 'w002' : doc?.segments[0]?.words?.[0]?.id)
	);
	const wordsOf = $derived(
		new Map((doc?.segments ?? []).flatMap((s) => (s.words ?? []).map((w) => [w.id, w] as const)))
	);
	const selWord = $derived(wordsOf.get(selected ?? '') ?? doc?.segments[0]?.words?.[0] ?? null);
	const selGloss = $derived(selWord ? (gloss?.words[selWord.id] ?? null) : null);
	const selAnalysis = $derived(
		selWord && doc
			? (selWord.analysis ?? doc.analysis_defaults_words ?? doc.analysis_defaults)
			: null
	);
	const selConstruction = $derived(
		selWord && doc && gloss ? constructionForWord(doc, gloss, selWord.id) : null
	);

	interface Copy {
		title: string;
		description: string;
		open: string;
		headline: string;
		emphasis: string;
		intro: string;
		zipTitle: string;
		zipNote: string;
		publishedNote: string;
		soonNote: string;
		specimenLead: string;
		sample: string;
		privacyLine: string;
		privacyLink: string;
		supportLink: string;
		editioLink: string;
		bibliographyLink: string;
		sourcesLink: string;
	}

	const T: Record<Lang, Copy> = {
		pl: bindProse({
			title: 'Doce Nos — modlitwa po łacinie ze zrozumieniem',
			description:
				'Bezpłatny modlitewnik łaciński z przekładami, objaśnieniami gramatycznymi i wymową. Zawiera porządek Mszy według Mszału z 1962 roku i modlitwy do osobistej lektury.',
			open: 'Otwórz modlitewnik',
			headline: 'Modlitwa po łacinie',
			emphasis: 'ze zrozumieniem',
			intro:
				'Modlitwy i porządek Mszy według Mszału z 1962 roku. Z polskim przekładem, wymową i objaśnieniami słów.',
			zipTitle: 'Pobierz plik ZIP',
			zipNote: 'kopia do pobrania',
			publishedNote: 'z wydania na GitHubie',
			soonNote: 'W przygotowaniu',
			specimenLead: 'Wybierz słowo, aby zobaczyć jego objaśnienie.',
			sample: 'Przykład modlitwy',
			privacyLine: 'Bez rejestracji, bez plików cookie, bez reklam.',
			privacyLink: 'prywatność',
			supportLink: 'kontakt',
			editioLink: 'o wydaniu',
			bibliographyLink: 'bibliografia',
			sourcesLink: 'kod źródłowy na GitHubie'
		}),
		en: {
			title: 'Doce Nos — prayer in Latin with understanding',
			description:
				'A free Latin prayer book with translations, grammar notes, and pronunciation. It includes the Order of Mass from the 1962 Roman Missal and prayers for personal use.',
			open: 'Open the prayer book',
			headline: 'Prayer in Latin',
			emphasis: 'with understanding',
			intro:
				'Prayers and the Order of Mass from the 1962 Roman Missal, with English translations, pronunciation and grammar notes.',
			zipTitle: 'Download ZIP file',
			zipNote: 'a copy to keep',
			publishedNote: 'from the GitHub release',
			soonNote: 'Coming later',
			specimenLead: 'Select a Latin word to explore its meaning.',
			sample: 'Sample prayer',
			privacyLine: 'No registration, no cookies, no ads.',
			privacyLink: 'privacy',
			supportLink: 'contact',
			editioLink: 'about this edition',
			bibliographyLink: 'bibliography',
			sourcesLink: 'source code on GitHub'
		}
	};

	const t = $derived(T[lang]);

	// The versioned release asset, resolved by the server load — see
	// +page.server.ts for why the landing can link an exact version.
	const ZIP = $derived(data.zip);
</script>

<svelte:head>
	<title>{t.title}</title>
	<meta name="description" content={t.description} />
	<!-- Spelled out rather than left to the scrapers' title fallback: the
	     landing is the page an announcement links, so its card is the one
	     that has to be right everywhere. -->
	<meta property="og:title" content={t.title} />
	<meta property="og:description" content={t.description} />
</svelte:head>

<div class="page welcome">
	<main>
		<header class="masthead">
			<Brand size={38} heading />
			<SurfaceNav {lang} base="" />
		</header>

		<div class="spread">
			<div class="intro">
				<h2>{t.headline} <em>{t.emphasis}</em></h2>
				<p>{t.intro}</p>
				<div class="ways">
					<a class="way primary" href="/app/{lang}">
						<Icon name="book" size={21} />{t.open}
					</a>
					<a class="way download" href={ZIP} rel="external">
						<svg
							viewBox="0 0 24 24"
							width="18"
							height="18"
							aria-hidden="true"
							fill="none"
							stroke="currentColor"
							stroke-width="1.7"
							stroke-linecap="round"
							stroke-linejoin="round"
						>
							<path
								d="M12 3.5v9.5m0 0-3.8-3.8M12 13l3.8-3.8M4.5 16.5v2.8a1.2 1.2 0 0 0 1.2 1.2h12.6a1.2 1.2 0 0 0 1.2-1.2v-2.8"
							/>
						</svg>
						<span>{t.zipTitle}</span>
						{#if data.version}<span class="sr-only">{t.zipNote}</span><span class="way-version"
								>v{data.version}</span
							>
						{:else}<span class="sr-only">{t.publishedNote}</span>{/if}
					</a>
				</div>
			</div>

			{#if data.specimen && doc && gloss}
				<section class="specimen-section" aria-label={t.sample}>
					<div class="specimen">
						<div class="reader-tabs requires-script">
							<HelpLevels {lang} bind:value={helpLevel} />
						</div>
						<div class="passage">
							<TextBody
								showTranslationSources={false}
								{doc}
								{gloss}
								{lang}
								{helpLevel}
								selectedId={selected}
								ontap={(id) => (chosen = id)}
							/>
						</div>
						<cite>{data.specimen.motto ? M[lang].mottoRef : doc.title}</cite>
						<p class="lead requires-script">{t.specimenLead}</p>
						<noscript
							><p class="lead">
								{lang === 'pl'
									? 'Włącz JavaScript, aby sprawdzić znaczenie i formę dowolnego słowa.'
									: 'Turn on JavaScript to explore the meaning and form of each word.'}
							</p></noscript
						>
						{#if selWord && selAnalysis}
							<WordPanel
								word={selWord}
								gloss={selGloss}
								analysis={selAnalysis}
								construction={selConstruction}
								lex={data.specimen.lex}
								{lang}
								inline
								onnavigate={(id) => {
									if (wordsOf.has(id)) chosen = id;
									else if (!data.specimen?.motto)
										location.assign(
											`/app/${lang}/${doc.id.replace('.', '/')}?w=${encodeURIComponent(id)}`
										);
								}}
							/>
						{/if}
					</div>
				</section>
			{/if}
		</div>

		<footer>
			<div class="footer-row">
				<p class="privacy-line">{t.privacyLine}</p>
				<nav aria-label="Doce Nos" class="foot-links">
					<a href="/{lang}/privacy">{t.privacyLink}</a>
					<a href="/{lang}/support">{t.supportLink}</a>
					<a href="/app/{lang}/editio">{t.editioLink}</a>
					<a href="/app/{lang}/bibliographia">{t.bibliographyLink}</a>
					<a href="https://github.com/docenos" rel="external">{t.sourcesLink}</a>
				</nav>
			</div>
			<p class="future">
				{t.soonNote} <span aria-hidden="true">·</span> Google Play, App Store, F-Droid
			</p>
		</footer>
	</main>
</div>

<style>
	.masthead,
	.masthead :global(nav),
	.masthead :global(h1),
	.ways,
	.way,
	.footer-row,
	.foot-links {
		display: flex;
		align-items: center;
	}
	.masthead {
		justify-content: space-between;
		border-bottom: 1px solid var(--border);
		padding-block: 0.6rem 1.25rem;
		gap: 10px;
	}
	.masthead :global(h1) {
		margin: 0;
		font-size: clamp(23px, 2rem, 34px);
		font-weight: 550;
		line-height: 1;
		letter-spacing: 0.065em;
		text-indent: 0;
		white-space: nowrap;
		gap: 0.42em;
	}
	.masthead :global(nav) {
		gap: 6px;
		font: 500 min(0.875rem, 16px)/1.3 var(--ui);
	}
	.spread {
		display: grid;
		--gutter: clamp(2rem, 5vw, 4.5rem);
		grid-template-columns: minmax(0, 1fr) calc(26rem + var(--gutter) + 1px);
		align-items: start;
		gap: var(--gutter);
		margin: clamp(3rem, 7.5vh, 6rem) auto;
	}
	.intro {
		padding-top: 2rem;
	}
	h2 {
		color: var(--ink);
		text-align: inherit;
		font-weight: 500;
		font-size: clamp(2.4rem, 4.1vw, 3.55rem);
		letter-spacing: -0.032em;
		margin: 0;
		line-height: 1.04;
		text-wrap: balance;
	}
	h2 em {
		display: block;
		color: var(--rubric);
		font-weight: 400;
	}
	.intro p {
		font-size: 1.26rem;
		line-height: 1.5;
		color: var(--ink-soft);
		max-width: 22rem;
		margin: 1.6rem 0 2rem;
		text-wrap: pretty;
	}
	.ways {
		flex-direction: column;
		align-items: flex-start;
		gap: 0.45rem;
	}
	.way {
		gap: 0.6rem;
		text-decoration: none;
		justify-content: center;
		font: 500 min(0.95rem, 17px)/1.3 var(--ui);
		min-height: 44px;
	}
	.primary {
		padding: 0.8rem 1.4rem;
		min-height: 50px;
		border: 1px solid var(--rubric);
		border-radius: 0.45rem;
		background: var(--rubric);
		color: var(--bg);
	}
	.primary:hover {
		background: var(--word-ink);
	}
	.download {
		font-size: min(0.86rem, 15px);
		color: var(--ink-soft);
		padding-inline: 0.25rem;
	}
	.download:hover,
	.foot-links a:hover {
		color: var(--rubric);
		text-decoration: underline;
	}
	.way-version {
		font-weight: 400;
	}
	.specimen-section {
		border-inline-start: 1px solid var(--border);
		padding-inline-start: var(--gutter);
		min-width: 0;
	}
	.specimen {
		max-width: 26rem;
		margin-inline: auto;
	}
	.reader-tabs {
		container: help / inline-size;
	}
	.reader-tabs :global(.options) {
		justify-content: space-between;
	}
	.passage {
		padding-top: 2rem;
		text-align: center;
		--reading: 1.78rem;
	}
	cite,
	.lead {
		display: block;
		text-align: center;
		font: 450 0.85rem/1.45 var(--ui);
		color: var(--ink-soft);
	}
	cite {
		color: var(--rubric);
		font-size: 0.77rem;
		letter-spacing: 0.04em;
		font-weight: 600;
		margin-top: 0.7rem;
	}
	.lead {
		margin: 1.75rem 0 0;
	}
	.specimen :global(.sheet.inline) {
		margin-top: 1rem;
	}
	footer {
		border-top: 1px solid var(--border);
		padding-block: 1.5rem;
		color: var(--ink-soft);
		font: 440 0.8rem/1.6 var(--ui);
	}
	.footer-row {
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.6rem 1rem;
	}
	footer p {
		margin: 0;
	}
	.foot-links {
		flex-wrap: wrap;
		gap: 0.3rem 1.1rem;
	}
	.foot-links a {
		color: inherit;
		text-decoration: none;
	}
	.future {
		margin-top: 0.45rem;
		font-size: 0.75rem;
	}
	@container welcome (max-width: 54rem) {
		.spread {
			grid-template-columns: minmax(0, 1fr);
			margin: 2.25rem auto;
			gap: 1.7rem;
		}
		.intro {
			text-align: center;
			padding: 0;
		}
		.intro p {
			margin: 1rem auto 1.25rem;
			max-width: 24rem;
			font-size: 1.1rem;
		}
		.ways {
			align-items: center;
			gap: 0.15rem;
		}
		.specimen-section {
			border: 0;
			padding: 0;
		}
		.passage {
			padding-top: 1.5rem;
			--reading: 1.55rem;
		}
		.lead {
			margin-top: 1.15rem;
		}
		.footer-row {
			flex-direction: column;
			align-items: start;
		}
	}
	@media (max-width: 32rem) {
		.masthead {
			padding: 0 0 0.65rem;
		}
		.masthead :global(h1) {
			font-size: clamp(20px, 6.6vw, 27px);
		}
		.masthead :global(.portal) {
			width: 30px;
			height: 30px;
		}
		.masthead :global(nav) {
			gap: 0;
		}
		.spread {
			margin-top: 1.75rem;
			gap: 0.8rem;
		}
		.primary {
			width: 100%;
		}
		h2 {
			font-size: clamp(1.95rem, 9.3vw, 2.4rem);
		}
		.lead {
			font-size: 0.79rem;
		}
		.intro p {
			font-size: 1.05rem;
		}
	}
</style>
