<script lang="ts">
	// The foot of a reading surface: the prayer before and the prayer after,
	// so the book can be walked without going back to the catalogue. The
	// reading pages and the ordo movements had a copy each — same markup,
	// same seven CSS rules, different only in how a link is spelled — and
	// the two are seen one after the other by anyone following the Mass, so
	// a drift between them is a drift a reader notices.
	import Icon from './Icon.svelte';
	import { M, type Lang } from '$lib/i18n';

	let {
		lang,
		titleLang = 'la',
		prev,
		next
	}: {
		lang: Lang;
		/** The title language can differ from the navigation label. */
		titleLang?: Lang | 'la';
		prev?: { href: string; title: string };
		next?: { href: string; title: string };
	} = $props();
	const msgs = $derived(M[lang]);
</script>

<nav class="pager" aria-label={msgs.pagerAria}>
	{#if prev}
		<a class="pager-link" href={prev.href}
			><span class="chev" aria-hidden="true"><Icon name="back" /></span>
			<span lang={titleLang}>{prev.title}</span></a
		>
	{:else}
		<span></span>
	{/if}
	{#if next}
		<a class="pager-link pager-next" href={next.href}
			><span lang={titleLang}>{next.title}</span>
			<span class="chev" aria-hidden="true"><Icon name="forward" /></span></a
		>
	{/if}
</nav>

<style>
	.pager {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
		margin-top: 3rem;
		padding-top: 1.1rem;
		border-top: 1px solid var(--border);
	}

	.pager-link {
		/* Share the available width instead of squeezing the shorter title. */
		flex: 1 1 0;
		min-inline-size: 0;
		/* A long title must fit beside the other direction, including at
		   the largest reading size on a narrow screen. */
		overflow-wrap: anywhere;
		color: var(--ink-soft);
		text-decoration: none;
		font-size: 1.05rem;
		/* the block padding is the touch target (WCAG 2.5.8's 24px — the
		   bare line measured 22, the geometry campaign's find), the
		   margin gives the room back to the row */
		padding-block: 0.25rem;
		margin-block: -0.25rem;
	}

	.pager-link:hover {
		color: var(--ink);
	}

	.pager-next {
		text-align: right;
		margin-left: auto;
	}

	/* EB Garamond centers its guillemets on the x-height, which reads
	   low beside capital-initial titles — raise them optically. */
	.chev {
		position: relative;
		top: -0.05em;
	}

	@media print {
		.pager {
			display: none;
		}
	}
</style>
