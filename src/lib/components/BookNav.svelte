<script lang="ts">
	import { onMount } from 'svelte';
	import { M, type Lang } from '$lib/i18n';
	import { readStored, writeStored } from '$lib/storage';
	import { where } from '$lib/where.svelte';
	import { readBookmarks, bookmarkKey, updateBookmarks, type Bookmark } from '$lib/bookmarks';
	import favicon from '$lib/assets/favicon.svg';
	import LangMenu from './LangMenu.svelte';
	import ReadingPreferences from './ReadingPreferences.svelte';
	import Icon from './Icon.svelte';
	import Search from './Search.svelte';
	import Library, { categories, keys, type Section } from './Library.svelte';
	let {
		lang,
		parent,
		parentLabel,
		parentLang,
		title,
		category
	}: {
		lang: Lang;
		parent?: string;
		parentLabel?: string;
		parentLang?: string;
		title?: string;
		category?: string;
	} = $props();
	const copy = $derived(M[lang].reader);
	const group = $derived(category ?? where.path.split('/')[1]);
	const active = $derived<Section | undefined>(
		['ordinarium', 'ordo', 'formularium', 'commemoratio', 'proprium'].includes(group)
			? 'mass'
			: group === 'psalmi'
				? 'psalms'
				: group === 'defunctorum'
					? 'departed'
					: ['orationes', 'litaniae'].includes(group)
						? 'prayers'
						: undefined
	);
	let section = $state<Section | null>(null);
	let collapsed = $state(false);
	let items = $state<Bookmark[]>([]);
	const path = $derived(bookmarkKey(lang, where.path));
	const marked = $derived(items.some((x) => x.path === path));
	function refresh() {
		items = readBookmarks();
		collapsed = readStored('scrutabor-rail') === 'closed';
		document.documentElement.dataset.rail = collapsed ? 'closed' : 'open';
	}
	onMount(() => {
		refresh();
		window.addEventListener('storage', refresh);
		window.addEventListener('pageshow', refresh);
		return () => {
			window.removeEventListener('storage', refresh);
			window.removeEventListener('pageshow', refresh);
		};
	});
	function toggle() {
		collapsed = !collapsed;
		document.documentElement.dataset.rail = collapsed ? 'closed' : 'open';
		writeStored('scrutabor-rail', document.documentElement.dataset.rail);
	}
	function remove(key: string) {
		items = updateBookmarks(items, key);
	}
</script>

<nav class="book-nav" aria-label={copy.library}>
	<div class="book-rail">
		<a class="brand" href="/app/{lang}" aria-label="Scrutabor"
			><img src={favicon} alt="" width="31" height="31" /></a
		>
		<Search {lang} />
		<div class="rail-items requires-script">
			{#each keys as key (key)}
				<button
					type="button"
					aria-haspopup="dialog"
					aria-current={key === active ? 'true' : undefined}
					onclick={() => (section = key)}
				>
					<Icon name={categories[key]} size={21} />{copy[key]}
				</button>
			{/each}
		</div>
	</div>
	<div class="book-top">
		<button
			type="button"
			class="icon-action collapse requires-script"
			aria-label={copy.sidebar}
			aria-expanded={!collapsed}
			onclick={toggle}><Icon name="panel" size={20} /></button
		>
		<ol class="trail">
			<li><a class="home" href="/app/{lang}" aria-label={M[lang].bookHome}>Scrutabor</a></li>
			{#if parent && parentLabel}
				<li>
					<span class="sep" aria-hidden="true"></span><a href={parent} lang={parentLang}
						>{parentLabel}</a
					>
				</li>
			{:else}
				<li class="requires-script">
					<span class="sep" aria-hidden="true"></span><button
						type="button"
						aria-haspopup="dialog"
						onclick={() => (section = active ?? 'prayers')}
						>{active ? copy[active] : copy.library} <Icon name="down" size={15} /></button
					>
				</li>
			{/if}
		</ol>
		<button
			class="mobile-library requires-script"
			type="button"
			aria-haspopup="dialog"
			onclick={() => (section = active ?? 'prayers')}
			><Icon name="grid" />{copy.library}<Icon name="down" size={13} /></button
		>
		<noscript><a href="/app/{lang}">{copy.library}</a></noscript>
		<div class="nav-right">
			{#if title}
				<button
					type="button"
					class="icon-action save requires-script"
					aria-pressed={marked}
					aria-label={marked ? copy.remove : copy.save}
					onclick={() => (items = updateBookmarks(items, path, marked ? undefined : title))}
				>
					<Icon name="bookmark" filled={marked} />
				</button>
			{/if}
			<ReadingPreferences {lang} />
			<span class="sep"></span>
			<LangMenu {lang} />
		</div>
	</div>
</nav>
{#if section}
	<Library
		{lang}
		{parent}
		{parentLang}
		{parentLabel}
		{section}
		{items}
		onremove={remove}
		onclose={() => (section = null)}
	/>
{/if}

<style>
	.book-nav {
		font: 500 min(0.875rem, 16px)/1.3 var(--ui);
		color: var(--ink);
	}
	.book-rail,
	.book-top {
		position: fixed;
		top: 0;
		z-index: 6;
	}
	.book-rail {
		left: 0;
		bottom: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		background: var(--rail);
		border-right: 1px solid var(--border);
		width: var(--rail-width);
		padding: 0 6px env(safe-area-inset-bottom);
		font-size: min(0.75rem, 13px);
		overflow-y: auto;
		scrollbar-width: thin;
	}
	button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 7px;
		min-height: 44px;
		appearance: none;
		background: none;
		border: none;
		color: inherit;
		padding: 0;
		cursor: pointer;
		font: inherit;
	}
	a {
		text-decoration: none;
	}
	.brand {
		min-height: var(--bar-height);
		display: grid;
		place-items: center;
	}
	.rail-items {
		display: grid;
		gap: 4px;
		width: 100%;
		margin-top: 8px;
		padding: 10px 0;
		border-top: 1px solid var(--border);
	}
	.rail-items button,
	.book-rail :global(.search-trigger) {
		flex-direction: column;
		justify-content: center;
		align-items: center;
		flex: none;
		width: 100%;
		min-height: clamp(50px, 9vh, 74px);
		gap: 7px;
		padding: 5px 1px;
		border-radius: 7px;
		font-weight: 470;
		color: var(--ink-soft);
		overflow-wrap: anywhere;
	}
	.rail-items button[aria-current] {
		background: var(--surface);
		color: var(--rubric);
		font-weight: 610;
		box-shadow: 0 0 0 1px var(--border);
	}
	.book-rail :global(.search-trigger svg) {
		width: 21px;
		height: 21px;
		stroke-width: 1.6;
	}
	.rail-items button:hover,
	.book-rail :global(.search-trigger:hover) {
		color: var(--rubric);
		background: var(--surface);
	}
	:global(html[data-rail='closed']) .book-rail {
		display: none;
	}
	.book-top,
	.nav-right,
	.trail,
	.trail li {
		display: flex;
		align-items: center;
		min-width: 0;
	}
	.book-top {
		height: var(--bar-height);
		left: var(--rail-width);
		right: 0;
		background: var(--bg);
		border-bottom: 1px solid var(--border);
		padding: 0 clamp(12px, 2.4vw, 36px);
		gap: 8px;
	}
	.nav-right {
		margin-left: auto;
		flex: none;
	}
	.trail {
		margin: 0;
		list-style: none;
		padding: 0;
	}
	.trail li:first-child {
		flex: none;
	}
	.trail li:last-child a {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		line-height: 2.5;
	}
	.trail .home {
		font:
			500 min(1.63rem, 30px)/1 'EB Garamond Variable',
			Georgia,
			serif;
		letter-spacing: -0.03em;
	}
	.trail a:hover,
	.trail button:hover,
	.mobile-library:hover,
	.mobile-library :global(svg:first-child),
	.save[aria-pressed='true'] {
		color: var(--accent);
	}
	.sep {
		display: block;
		width: 1px;
		height: 1.3em;
		background: var(--border);
		margin-inline: clamp(12px, 1.8vw, 22px);
		flex: none;
	}
	.nav-right .sep {
		margin-inline: 10px;
	}
	.mobile-library {
		display: none;
	}
	@media (max-width: 649px) {
		.book-rail,
		.trail,
		.collapse,
		.nav-right .sep {
			display: none;
		}
		.book-top {
			padding: 0 10px 0 16px;
			gap: 0;
			font-size: min(0.85rem, 14px);
		}
		.mobile-library {
			display: inline-flex;
			gap: 6px;
		}
	}
	@media (max-height: 460px) {
		.brand {
			min-height: 46px;
		}
	}
	@media print {
		.book-nav {
			display: none;
		}
	}
</style>
