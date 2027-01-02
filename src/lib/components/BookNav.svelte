<script lang="ts">
	import { onMount } from 'svelte';
	import { M, type Lang } from '$lib/i18n';
	import { where } from '$lib/where.svelte';
	import { readBookmarks, toggleBookmark } from '$lib/bookmarks';
	import Brand from './Brand.svelte';
	import LangMenu from './LangMenu.svelte';
	import ReadingPreferences from './ReadingPreferences.svelte';
	import Icon from './Icon.svelte';
	import Search from './Search.svelte';
	import Library, { categories, keys, sectionFor, type Section } from './Library.svelte';
	let {
		lang,
		parent,
		parentLabel,
		parentLang,
		title,
		current,
		currentLang,
		category,
		items = $bindable([]),
		startOrdo
	}: {
		lang: Lang;
		parent?: string;
		parentLabel?: string;
		parentLang?: string;
		title?: string;
		current?: string;
		currentLang?: string;
		category?: string;
		items?: string[];
		startOrdo?: string;
	} = $props();
	const copy = $derived(M[lang].reader);
	const group = $derived(category ?? where.path.split('/')[1]);
	const active = $derived(sectionFor(group));
	const label = $derived(current ?? title);
	let section = $state<Section | null>(null);
	let opener: HTMLButtonElement;
	const marked = $derived(items.includes(where.path));
	function refresh() {
		items = readBookmarks();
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
	export function openSection(key: Section, trigger: HTMLButtonElement) {
		opener = trigger;
		section = section === key ? null : key;
	}
	function closePanel() {
		section = null;
		opener.focus({ preventScroll: true });
	}
	function toggle(path: string) {
		items = toggleBookmark(items, path);
	}
</script>

<nav class="book-nav" aria-label={copy.menu}>
	<div class="book-rail">
		<a class="brand" href="/app/{lang}" aria-label="Doce Nos"><Brand size={31} /></a>
		<Search {lang} />
		<div class="rail-items requires-script">
			{#each keys as key (key)}
				<button
					type="button"
					aria-haspopup="dialog"
					aria-expanded={section === key}
					aria-current={key === active ? 'true' : undefined}
					onclick={(event) => openSection(key, event.currentTarget)}
				>
					<Icon name={categories[key]} size={21} />{copy[key]}
				</button>
			{/each}
		</div>
	</div>
	<div class="book-top">
		<button
			class="mobile-menu requires-script"
			type="button"
			aria-haspopup="dialog"
			aria-expanded={section !== null}
			aria-label={copy.menu}
			onclick={(event) => openSection(active ?? 'prayers', event.currentTarget)}
			><Icon name="menu" size={23} /></button
		>
		<ol class="trail" class:start={!!startOrdo} aria-label={copy.trail}>
			<li>
				<a class="home" href="/app/{lang}" aria-label={M[lang].bookHome}>
					{#if startOrdo}<span class="mobile-brand"><Brand size={24} /></span>{/if}
					<span class="wordmark">Doce Nos</span>
				</a>
			</li>
			{#if active}
				{@const key = active}
				<li class="section requires-script">
					<span class="sep" aria-hidden="true"></span><button
						type="button"
						aria-haspopup="dialog"
						aria-expanded={section === active}
						onclick={(event) => openSection(key, event.currentTarget)}>{copy[active]}</button
					>
				</li>
			{/if}
			{#if parent && parentLabel}
				<li class="parent">
					{#if active}<Icon name="next" size={13} />{:else}<span class="sep" aria-hidden="true"
						></span>{/if}
					<a href={parent} lang={parentLang}>{parentLabel}</a>
				</li>
			{/if}
			{#if label}
				<li class="current" aria-current="page" lang={currentLang ?? (title ? 'la' : lang)}>
					{#if parent || active}<Icon name="next" size={13} />{:else}<span
							class="sep"
							aria-hidden="true"
						></span>{/if}
					<span>{label}</span>
				</li>
			{/if}
		</ol>
		<noscript><a href="/app/{lang}">{M[lang].bookHome}</a></noscript>
		<div class="nav-right">
			{#if title}
				<button
					type="button"
					class="icon-action save requires-script"
					aria-pressed={marked}
					aria-label={marked ? copy.remove : copy.save}
					onclick={() => toggle(where.path)}
				>
					<Icon name="bookmark" filled={marked} />
				</button>
			{/if}
			<LangMenu {lang} />
			<span class="sep"></span>
			<ReadingPreferences {lang} />
		</div>
	</div>
</nav>
{#if section}
	<Library
		{lang}
		{parent}
		{parentLang}
		{parentLabel}
		{startOrdo}
		{section}
		onselect={(key) => (section = key)}
		{items}
		onreturn={closePanel}
		onremove={toggle}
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
	:global([data-theme='dark']) .book-rail {
		background: var(--bg);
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
		min-width: 44px;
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
	.rail-items:not(:has([aria-expanded='true'])) button[aria-current],
	.rail-items button[aria-expanded='true'] {
		background: var(--surface);
		color: var(--rubric);
		font-weight: 610;
		box-shadow: 0 0 0 1px var(--border);
	}
	@media (hover: hover) {
		.rail-items button:hover,
		.book-rail :global(.search-trigger:hover) {
			color: var(--rubric);
			background: var(--surface);
		}
	}
	:global([data-theme='dark']) .rail-items:not(:has([aria-expanded='true'])) button[aria-current],
	:global([data-theme='dark']) .rail-items button[aria-expanded='true'] {
		background: linear-gradient(var(--rubric), var(--rubric)) left center / 2px 64% no-repeat
			var(--word-wash);
		box-shadow: none;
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
		container: toolbar / inline-size;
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
	.trail li:first-child,
	.trail .section,
	.trail .parent {
		flex: none;
	}
	.trail li {
		white-space: nowrap;
	}
	.trail a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		text-decoration: none;
	}
	.trail .current span:last-child {
		overflow: hidden;
		text-overflow: ellipsis;
		color: var(--ink-soft);
		font-weight: 400;
	}
	.trail li:not(:first-child) :global(svg) {
		color: var(--ink-soft);
		margin-inline: clamp(6px, 0.8vw, 13px);
	}
	@container toolbar (max-width: 39rem) {
		.trail:has(.parent) .current {
			display: none;
		}
		.trail .parent {
			flex: 0 1 auto;
		}
		.trail .parent a {
			display: block;
			line-height: 44px;
			text-overflow: ellipsis;
			overflow: hidden;
		}
	}
	.wordmark {
		font:
			560 min(1.4rem, 25px)/1 'EB Garamond Variable',
			Georgia,
			serif;
		font-variant-caps: small-caps;
		letter-spacing: 0.065em;
		word-spacing: 0.055em;
		padding-bottom: 0.1em;
	}
	.trail a:hover,
	.trail button:hover,
	.mobile-menu:hover,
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
	.mobile-menu,
	.mobile-brand {
		display: none;
	}
	@media (max-width: 649px) {
		.book-rail,
		.trail:not(.start):not(:has(.parent)),
		.trail:not(.start) li:not(.parent),
		.nav-right .sep {
			display: none;
		}
		.trail .parent :global(svg) {
			transform: rotate(180deg);
			margin-left: 2px;
		}
		.trail .parent a {
			color: var(--ink-soft);
		}
		.trail.start .home {
			margin-left: 6px;
			gap: 8px;
		}
		.mobile-brand {
			display: flex;
		}
		.wordmark {
			font-size: min(1.24rem, 5.65vw, 22px);
		}
		.book-top {
			padding: 0 10px;
			gap: 0;
			font-size: min(0.85rem, 14px);
		}
		.mobile-menu {
			display: inline-flex;
			min-width: 44px;
		}
	}
	@media print {
		.book-nav {
			display: none;
		}
	}
</style>
