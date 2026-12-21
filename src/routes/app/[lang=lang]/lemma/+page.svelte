<script lang="ts">
	import AnalysisRow from '$lib/components/AnalysisRow.svelte';
	import ContentLoader from '$lib/components/ContentLoader.svelte';
	import PageNav from '$lib/components/PageNav.svelte';
	import SourceNotes from '$lib/components/SourceNotes.svelte';
	import WordIdentity from '$lib/components/WordIdentity.svelte';
	import { M, type Lang } from '$lib/i18n';
	import { externalDictionaryHref } from '$lib/lemma-url';
	import { describeLemmaGender, describeLemma } from '$lib/morph';
	import { pageUrl } from '$lib/url';

	let { data } = $props();
	const lang = $derived(data.lang as Lang);
	const msgs = $derived(M[lang]);
	type LemmaPayload = NonNullable<
		Awaited<ReturnType<(typeof import('$lib/lemma-data'))['lemmaData']>>
	>;
	let payload = $state<LemmaPayload | null>(null);
	let loading = $state(true);
	let failed = $state(false);
	let request = 0;

	async function loadEntry() {
		const mine = ++request;
		loading = true;
		failed = false;
		payload = null;
		const lemma = pageUrl().searchParams.get('l') ?? '';
		try {
			const found = lemma ? await (await import('$lib/lemma-data')).lemmaData(lang, lemma) : null;
			if (mine === request) payload = found;
		} catch {
			if (mine === request) failed = true;
		} finally {
			if (mine === request) loading = false;
		}
	}

	function retryEntry() {
		// Browser module failures may be cached for this document, so repeating
		// the same import is not a dependable retry. A reload preserves ?l= and
		// starts with a fresh module graph.
		location.reload();
	}

	$effect(() => {
		void lang;
		void loadEntry();
	});

	const lemma = $derived(payload?.lemma ?? '');
	const entry = $derived(payload?.entry ?? null);
	const gender = $derived(describeLemmaGender(entry));
	const sense = $derived(payload?.sense ?? null);
	const headword = $derived.by(() => {
		const forms = (entry?.head ?? lemma).split(',').map((form) => form.trim());
		if (entry?.pos === 'prep') {
			return (
				forms.find((form) => form.localeCompare(lemma, 'la', { sensitivity: 'base' }) === 0) ??
				forms[0]
			);
		}
		return forms[0];
	});
	const texts = $derived(payload?.occurrences ?? []);
</script>

<svelte:window onpopstate={loadEntry} onhashchange={loadEntry} />

<svelte:head>
	<title>{headword ? `${headword} — Scrutabor` : `Scrutabor`}</title>
	{#if sense}<meta name="description" content={sense.senses.join(', ')} />{/if}
</svelte:head>

<div class="page">
	<PageNav {lang} current={headword} currentLang="la" />

	{#if loading}
		<span class="sr-only requires-script" role="status" aria-live="polite">{msgs.lemmaLoading}</span
		>
		<main class="requires-script" aria-busy="true">
			<ContentLoader variant="lemma" />
		</main>
	{:else if failed}
		<main>
			<div class="load-failure" role="alert">
				<p>{msgs.lemmaLoadFailed}</p>
				<button type="button" onclick={retryEntry}>{msgs.searchRetry}</button>
			</div>
		</main>
	{:else if !entry}
		<main><p class="notfound">{msgs.notFound}</p></main>
	{:else}
		<main>
			<WordIdentity form={headword} {lang} level={1} placement="page" />

			<div class="lexical-summary">
				<AnalysisRow label={msgs.wordEntryLabel} id="lemma-entry-label" level={2} first>
					<p class="head">
						<i lang="la">{entry.head}</i>{#if gender}&nbsp;<span class="gender">{gender}</span
							>{/if}{#if sense}<span class="head-senses">{' — '}{sense.senses.join(', ')}</span
							>{/if}
					</p>
					{#if sense?.note}
						<p class="note">{sense.note}</p>
						<SourceNotes citations={sense.note_citations} {lang} />
					{/if}
					<SourceNotes citations={payload?.sources} {lang} />
				</AnalysisRow>

				<AnalysisRow label={msgs.grammarTitle} id="lemma-grammar-label" level={2}>
					<p class="grammar">{describeLemma(entry, lang)}</p>
				</AnalysisRow>

				{#if sense?.derivatives}
					<AnalysisRow label={msgs.derivativesLabel} id="lemma-derivatives-label" level={2}>
						<p class="derivatives">{sense.derivatives.join(', ')}</p>
					</AnalysisRow>
				{/if}
			</div>

			{#if texts.length > 0}
				<section class="occurrences in-two">
					<h2 class="smallcaps">{msgs.occurrences}</h2>
					{#each texts as text (text.textKey)}
						<p class="occ-row">
							<span class="occ-title" lang="la">{text.title}</span>
							<span class="occ-forms">
								{#each text.items as occurrence, index (occurrence.wordId)}{#if index > 0}{', '}{/if}<a
										class="occ-form"
										lang="la"
										href={occurrence.href}>{occurrence.form}</a
									>{/each}
							</span>
						</p>
					{/each}
				</section>
			{/if}

			<p class="external smallcaps">
				{msgs.externalDict}:
				<a href={externalDictionaryHref(lemma)} target="_blank" rel="external noopener">Logeion</a>
			</p>
		</main>
	{/if}
</div>

<style>
	.lexical-summary {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		column-gap: 0.8rem;
		margin: 1.25rem auto 0;
		padding: 1.15rem 1.4rem 1.25rem;
		background: var(--wash);
		border: 1px solid var(--border);
		border-radius: 0.9rem;
	}

	.head,
	.grammar,
	.derivatives {
		margin: 0;
		font-size: 1rem;
	}

	.gender {
		font-size: 0.9rem;
	}

	.note {
		margin: 0.35rem 0 0;
		font-size: 1rem;
	}

	.occurrences {
		margin: 2.4rem auto 0;
	}

	.occ-row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.15rem 1rem;
		margin: 0 0 0.5rem;
		border-bottom: 1px solid var(--border);
		padding-bottom: 0.5rem;
	}

	.occ-title {
		min-width: 0;
		max-width: 100%;
		font-size: 1.05rem;
		overflow-wrap: anywhere;
	}

	.occ-forms {
		margin-inline-start: auto;
		text-align: right;
		font-size: 1.05rem;
		line-height: 1.9;
	}

	.occ-form {
		color: inherit;
		text-decoration: none;
		border-bottom: 1px dotted var(--rubric);
	}

	.occ-form:hover {
		color: var(--rubric);
	}

	.notfound {
		margin: 3rem 0;
		text-align: center;
		color: var(--ink-soft);
	}

	.load-failure {
		margin: 3rem 0;
		text-align: center;
		color: var(--ink-soft);
	}

	.load-failure p {
		margin: 0;
	}

	.load-failure button {
		margin-top: 0.5rem;
		padding: 0;
		border: 0;
		background: none;
		color: var(--rubric);
		font: inherit;
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}

	.external {
		margin: 2.8rem 0 0;
		text-align: center;
		font-size: 0.75rem;
		color: var(--ink-soft);
	}

	.external a {
		color: inherit;
	}

	.external a:hover {
		color: var(--ink);
	}

	@media (max-width: 36rem) {
		.lexical-summary {
			display: block;
			padding: 1rem 1.05rem 1.1rem;
		}
	}
</style>
