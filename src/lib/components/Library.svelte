<script module lang="ts">
	export const categories = {
		prayers: 'book',
		mass: 'church',
		psalms: 'psalm',
		departed: 'cross',
		bookmarks: 'bookmark'
	} as const;
	export type Section = keyof typeof categories;
	export const keys = Object.keys(categories) as Section[];
</script>

<script lang="ts">
	import { M, type Lang } from '$lib/i18n';
	import type { Bookmark } from '$lib/bookmarks';
	import { where } from '$lib/where.svelte';
	import Icon from './Icon.svelte';
	import ReaderDialog from './ReaderDialog.svelte';
	import Search from './Search.svelte';
	let {
		lang,
		parent,
		parentLang,
		parentLabel,
		section,
		items,
		onremove,
		onclose
	}: {
		lang: Lang;
		parent?: string;
		parentLang?: string;
		parentLabel?: string;
		section: Section;
		items: Bookmark[];
		onremove: (path: string) => void;
		onclose: () => void;
	} = $props();
	const copy = $derived(M[lang].reader);
	const sections: Record<Exclude<Section, 'bookmarks'>, string[]> = {
		prayers: ['orationes', 'litaniae'],
		mass: ['ordinarium', 'proprium'],
		psalms: ['psalmi'],
		departed: ['defunctorum']
	};
	let selected = $derived(section);
	const catalog = import('$lib/catalog');
	let list: HTMLDivElement;
	function switchTo(value: Section) {
		selected = value;
		list.scrollTop = 0;
	}
</script>

<ReaderDialog {lang} title={copy.library} {onclose} placement="library">
	<div class="links">
		<Search {lang} {onclose} />
		<a href="/app/{lang}" onclick={onclose}>{copy.home}</a>
	</div>
	{#if parent && parentLabel && !parent.startsWith('/app/' + lang + '/ordo') && !parent.endsWith('/formularium')}
		<a class="parent" href={parent} lang={parentLang} onclick={onclose}>{parentLabel}</a>
	{/if}
	<div class="sections">
		{#each keys as key (key)}
			<button type="button" aria-pressed={selected === key} onclick={() => switchTo(key)}
				>{copy[key]}</button
			>
		{/each}
	</div>
	<div class="listing" bind:this={list}>
		{#if selected === 'bookmarks'}
			{#each items as item (item.path)}
				<div class="saved-row">
					<a href={'/app' + item.path} onclick={onclose}
						><span lang="la">{item.title}</span><small>{item.path.slice(1, 3).toUpperCase()}</small
						></a
					>
					<button
						class="icon-action"
						type="button"
						aria-label={copy.remove + ' · ' + item.title}
						onclick={() => onremove(item.path)}><Icon name="bookmark" filled /></button
					>
				</div>
			{:else}
				<p>{copy.empty}</p>
			{/each}
		{:else}
			{#if selected === 'mass'}
				<a
					href={parent?.startsWith('/app/' + lang + '/ordo') ? parent : '/app/' + lang + '/ordo'}
					onclick={onclose}><span lang="la">Ordo Missæ</span><small>{copy.order}</small></a
				>
				<a href="/app/{lang}/formularium" onclick={onclose}>{M[lang].dayPicker.catalogTitle}</a>
			{/if}
			{#await catalog}
				<p role="status">…</p>
			{:then library}
				{#each library.shelves(lang) as shelf (shelf.category)}
					{#if sections[selected].includes(shelf.category)}
						{#if selected === 'prayers' || selected === 'mass'}<h3>{shelf.label[lang]}</h3>{/if}
						{#each shelf.texts as t (t.slug)}
							{@const path = '/' + shelf.category + '/' + t.slug}
							<a
								href={'/app/' + lang + path}
								aria-current={where.path === path ? 'page' : undefined}
								onclick={onclose}
							>
								<span lang="la">{t.title}</span>
								{#if t.localizedTitle[lang] && t.localizedTitle[lang] !== t.title}<small
										>{t.localizedTitle[lang]}</small
									>{/if}
							</a>
						{/each}
					{/if}
				{/each}
			{:catch}
				<p role="status">{copy.failed}</p>
			{/await}
		{/if}
	</div>
</ReaderDialog>

<style>
	.links,
	.sections,
	.saved-row {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.links {
		justify-content: space-between;
	}
	.links a,
	.parent {
		color: var(--rubric);
		text-decoration: none;
		padding: 10px 0;
	}
	.sections {
		flex-wrap: wrap;
		margin: 0.6em 0 1em;
	}
	.sections button {
		color: var(--ink-soft);
		background: var(--rail);
		border: none;
		font: inherit;
		min-height: 40px;
		padding: 0 0.7em;
		border-radius: 6px;
		cursor: pointer;
	}
	.sections [aria-pressed='true'] {
		color: var(--rubric);
		box-shadow: inset 0 0 0 1.5px var(--accent);
		background: var(--surface);
	}
	.listing {
		max-height: 52dvh;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.listing a {
		display: grid;
		min-height: 44px;
		align-content: center;
		flex: 1;
		gap: 0.2em;
		padding: 0.6em;
		border-bottom: 1px solid var(--border);
		text-decoration: none;
		overflow-wrap: anywhere;
	}
	.listing a span {
		font:
			500 1.25rem/1.16 'EB Garamond Variable',
			Georgia,
			serif;
	}
	.listing small,
	.listing p {
		font-size: 0.94em;
		color: var(--ink-soft);
		font-weight: 430;
	}
	.listing h3 {
		margin: 1.2em 0.6em 0.2em;
		color: var(--rubric);
		text-transform: uppercase;
		letter-spacing: 0.09em;
		font-size: 0.84em;
	}
	.listing a:hover,
	.listing a[aria-current] {
		background: var(--wash);
		color: var(--rubric);
	}
	.saved-row button {
		color: var(--accent);
	}
	@media (pointer: coarse) {
		.sections button {
			min-height: 44px;
		}
	}
</style>
