<script lang="ts">
	import Flag from './Flag.svelte';
	import Menu from './Menu.svelte';
	import { LANGS, M, type Lang } from '$lib/i18n';
	import { pageUrl } from '$lib/url';
	import { where } from '$lib/where.svelte';

	// `base` is what stands before the language segment: the book lives
	// under /app, the landing pages at the origin root — the menu serves
	// both surfaces and only the prefix differs.
	let { lang, base = '/app' }: { lang: Lang; base?: string } = $props();

	// The same page in the other language. The path within a language comes
	// from the layout (see $lib/where) rather than from location.pathname,
	// which is a FILE path in a downloaded copy and has no language prefix
	// to cut. The query comes from the page's own URL (see $lib/url): an open
	// word panel travels as ?w=, and offline that query is inside the hash.
	function pathFor(l: Lang): string {
		return `${base}/${l}${where.path}${pageUrl().search}`;
	}
</script>

<Menu label={M[lang].langMenuAria}>
	{#snippet trigger()}
		{#if base === '/app'}{lang.toUpperCase()}{:else}<Flag {lang} />{/if}
	{/snippet}
	{#snippet children(close)}
		{#each LANGS.filter((candidate) => where.languages.includes(candidate)) as l (l)}
			<li>
				<!-- Closing the menu detaches its links before the router can
				     inherit the body's static-page navigation setting. -->
				<a
					class="menu-row"
					href={pathFor(l)}
					data-sveltekit-reload
					aria-current={l === lang ? 'true' : undefined}
					lang={l}
					onclick={close}
				>
					<Flag lang={l} />
					<span>{M[l].langName}</span>
				</a>
			</li>
		{/each}
	{/snippet}
</Menu>
