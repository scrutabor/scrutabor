<script lang="ts">
	import BookNav from './BookNav.svelte';
	import LangMenu from './LangMenu.svelte';
	import ReadingPreferences from './ReadingPreferences.svelte';
	import type { Lang } from '$lib/i18n';
	let {
		lang,
		base = '/app',
		...book
	}: {
		lang: Lang;
		parent?: string;
		parentLabel?: string;
		parentLang?: string;
		current?: string;
		currentLang?: string;
		base?: string;
		title?: string;
		category?: string;
	} = $props();
</script>

{#if base === '/app'}
	<BookNav {lang} {...book} />
{:else}
	<nav>
		<ol class="trail smallcaps"><li><a href="/{lang}" class="back">Doce Nos</a></li></ol>
		<div class="nav-right"><LangMenu {lang} {base} /><ReadingPreferences {lang} /></div>
	</nav>
{/if}

<style>
	/* The settings are touch targets, so they grow with the text size like
	   everything else — and on the smallest phone at the largest size the
	   three of them plus the way back no longer fit on one line. They wrap
	   rather than push the page sideways. (Nothing to do with the size
	   setting in particular: a longer word than "Doce Nos" would have
	   done it too.) */
	nav {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
	}

	.nav-right {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		margin-inline-start: auto;
		gap: 0.5rem;
	}

	/* Every crumb the same height, whatever case it is written in.
	   `font-variant-caps: small-caps` only shrinks LOWERCASE letters;
	   capitals keep their full height. So "doce nos" came out uniformly
	   small and "Ordo Missæ" came out with two full-height letters
	   standing over small ones, and the second crumb read as though it
	   were set larger (owner, 2026-08-07 — it is not: both compute to
	   13.6px). Lowercased first, so the small-caps rule has only
	   lowercase to work on and the case a label happens to be written in
	   stops being a typographic decision. Same pairing as .who in
	   TextBody, for the same reason.
	   text-transform is paint: the DOM text, and so the accessible name,
	   is still "Ordo Missæ". */
	.trail {
		text-transform: lowercase;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		list-style: none;
		margin: 0;
		padding: 0;
		row-gap: 0.2rem;
	}

	.trail li {
		display: flex;
		align-items: center;
		white-space: nowrap;
	}

	.trail a {
		text-decoration: none;
		color: var(--ink-soft);
		font-size: 0.85rem;
		/* This label uses only small capitals alongside the language and settings icons. */
		transform: translateY(-0.12em);
	}

	.trail a:hover {
		color: var(--ink);
	}

	@media print {
		nav {
			display: none;
		}
	}
</style>
