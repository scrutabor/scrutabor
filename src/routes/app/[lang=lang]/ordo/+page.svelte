<script lang="ts">
	import PageNav from '$lib/components/PageNav.svelte';
	import MassControls from '$lib/components/MassControls.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import DayPicker from '$lib/components/DayPicker.svelte';

	import { dayHref } from '$lib/proper.svelte';
	import { M, type Lang } from '$lib/i18n';
	import { ORDO } from '$lib/ordo';

	let { data } = $props();

	const lang = $derived(data.lang as Lang);
	const msgs = $derived(M[lang]);
	let expanded = $state(false);
	const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI'];

	// The Mass at a glance: six movements, each its own page. This is also
	// the answer to "where am I" — a reader who looks up mid-Mass finds the
	// movement by name instead of scrolling a page as long as the whole ordo.
	const movements = $derived(
		ORDO.map((m) => ({
			...m,
			// What a reader will find there. The spine's own `kind` answers
			// this, so the index does not import the corpus — that would pull
			// every text into the bundle of a page that shows none.
			carried: m.entries.filter((e) => e.kind === 'text').map((e) => e.title)
		}))
	);
</script>

<svelte:head>
	<title>Ordo Missæ — Scrutabor</title>
	<meta name="description" content={msgs.ordoDescription} />
</svelte:head>

<div class="page">
	<PageNav {lang} category="ordo" current="Ordo Missæ" currentLang="la" />
	<main>
		<MassControls {lang} hasRoleChoice hasMassFormChoice>
			{#snippet day()}<DayPicker {lang} route={`/${lang}/ordo`} />{/snippet}
		</MassControls>
		<header>
			<div>
				<h1 lang="la">Ordo Missæ</h1>
				<p>{msgs.ordoSubtitle}</p>
			</div>
			<button
				class="requires-script"
				type="button"
				aria-expanded={expanded}
				aria-controls="movements"
				onclick={() => (expanded = !expanded)}
			>
				<Icon name="order" size={17} />{expanded
					? msgs.reader.hideDetails
					: msgs.reader.showDetails}
			</button>
		</header>
		<ol id="movements" class="movements" class:expanded>
			{#each movements as m, i (m.id)}
				<li>
					<a class="movement" href={dayHref(`/app/${lang}/ordo/${m.id}`)}>
						<span class="number" aria-hidden="true">{numerals[i]}</span>
						<span class="movement-head">
							<span class="movement-title" lang="la">{m.title}</span>
							<span class="translation">{m.label[lang]}</span>
						</span>
						<Icon name="next" size={17} />
						{#if m.carried.length}
							<span class="movement-carried" lang="la">{m.carried.join(' · ')}</span>
						{/if}
					</a>
				</li>
			{/each}
		</ol>
		<div class="formulary-catalog">
			<a href="/app/{lang}/formularium">
				<Icon name="day" size={18} />{msgs.dayPicker.catalogTitle}<Icon name="forward" size={16} />
			</a>
		</div>
	</main>
</div>

<style>
	header {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.35rem 1rem;
		margin-bottom: 1.4rem;
	}
	h1 {
		font-size: clamp(1.95rem, 3.8vw, 2.52rem);
		font-weight: 500;
		letter-spacing: -0.02em;
		line-height: 1.12;
		margin: 0;
		text-align: start;
	}
	header p {
		margin: 0.24rem 0 0;
		font-size: 1.14rem;
		line-height: 1.22;
		color: var(--ink-soft);
	}
	header p::first-letter,
	.translation::first-letter {
		text-transform: uppercase;
	}
	button,
	.formulary-catalog a {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		background: none;
		border: 0;
		padding: 0;
		color: var(--rubric);
		font: 550 min(0.86rem, 16px)/1.3 var(--ui);
		cursor: pointer;
		text-decoration: none;
	}
	button:hover,
	.formulary-catalog a:hover {
		text-decoration: underline;
		text-underline-offset: 0.25em;
	}
	.movements {
		list-style: none;
		margin: 0;
		padding: 0;
		border-top: 1px solid var(--border);
		container: movements / inline-size;
	}
	.movements li {
		border-bottom: 1px solid var(--border);
	}
	.movement {
		display: grid;
		grid-template-columns: 2.5rem minmax(0, 1fr) 18px;
		align-items: center;
		gap: 0.45rem 1rem;
		padding: 1.06rem 0.72rem 1.06rem 0;
		color: var(--rubric);
		text-decoration: none;
		overflow-wrap: anywhere;
	}
	.movement:hover,
	.movement:focus-visible {
		background: var(--word-wash);
	}
	.number {
		font-size: 1rem;
		text-align: center;
		letter-spacing: 0.025em;
		font-weight: 500;
	}
	.movement-head {
		display: grid;
		align-items: baseline;
		grid-template-columns: minmax(0, 1.16fr) minmax(0, 1fr);
		gap: 0.13rem 1rem;
	}
	.movement-title {
		font-size: 1.42rem;
		font-weight: 500;
		letter-spacing: -0.01em;
		line-height: 1.14;
		color: var(--ink);
	}
	.movement:hover .movement-title {
		color: var(--word-ink);
	}
	.translation {
		font-size: 1.04rem;
		line-height: 1.22;
		color: var(--ink-soft);
	}
	.movement-carried {
		grid-column: 2;
		font-size: 0.94rem;
		line-height: 1.42;
		color: var(--ink-soft);
	}
	@media screen and (scripting: enabled) {
		.movements:not(.expanded) .movement-carried {
			display: none;
		}
	}
	@container movements (max-width:39rem) {
		.movement-head {
			grid-template-columns: 1fr;
		}
		.movement {
			grid-template-columns: 1.6rem minmax(0, 1fr) 17px;
			padding: 0.85rem 0;
			column-gap: 0.68rem;
		}
		.movement-title {
			font-size: 1.27rem;
		}
		.translation {
			font-size: 0.98rem;
		}
	}
	@container movements (max-width:14rem) {
		.movement {
			grid-template-columns: 1.28rem minmax(0, 1fr);
			column-gap: 0.38rem;
		}
		.movement :global(svg) {
			display: none;
		}
	}
	.formulary-catalog {
		margin-top: 0.6rem;
	}
	@media (max-width: 649px) {
		header {
			margin-bottom: 0.75rem;
		}
	}
	@media print {
		button,
		.movement :global(svg) {
			display: none;
		}
		.movements li {
			break-inside: avoid;
		}
	}
</style>
