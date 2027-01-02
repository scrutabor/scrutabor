<script module lang="ts">
	export const categories = {
		prayers: 'book',
		mass: 'church',
		psalms: 'psalm',
		bookmarks: 'bookmark'
	} as const;
	export type Section = keyof typeof categories;
	export const keys = Object.keys(categories) as Section[];
	const sections: Record<Exclude<Section, 'bookmarks'>, string[]> = {
		prayers: ['orationes', 'litaniae', 'defunctorum'],
		mass: ['ordinarium', 'proprium'],
		psalms: ['psalmi']
	};
	export function sectionFor(group: string) {
		if (['ordo', 'formularium', 'commemoratio'].includes(group)) return 'mass';
		return keys.find((key) => key !== 'bookmarks' && sections[key].includes(group));
	}
</script>

<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { M, type Lang } from '$lib/i18n';
	import { where } from '$lib/where.svelte';
	import { menuLink } from '$lib/page-navigation';
	import Icon from './Icon.svelte';
	import ReaderDialog from './ReaderDialog.svelte';
	import Search from './Search.svelte';
	let {
		lang,
		parent,
		parentLang,
		parentLabel,
		startOrdo,
		section: selected,
		onselect,
		onreturn,
		items,
		onremove,
		onclose
	}: {
		lang: Lang;
		parent?: string;
		parentLang?: string;
		parentLabel?: string;
		startOrdo?: string;
		section: Section;
		onselect: (key: Section) => void;
		onreturn: () => void;
		items: string[];
		onremove: (path: string) => void;
		onclose: () => void;
	} = $props();
	const copy = $derived(M[lang].reader);
	const desktop = new MediaQuery('(min-width: 650px)');
	let panel = $state<HTMLDialogElement>();

	// Keep the rail operable while a section is open. The phone instead
	// uses the modal sheet, with its own focus and dismissal handling.
	$effect(() => {
		panel?.querySelector('button')?.focus({ preventScroll: true });
	});

	function outside(event: PointerEvent | FocusEvent) {
		const target = event.target;
		if (!panel || !(target instanceof Element) || panel.contains(target)) return;
		if (!target.closest('.rail-items, .trail button')) onclose();
	}

	function escape(event: KeyboardEvent) {
		if (panel && event.key === 'Escape') onreturn();
	}

	const followLink = menuLink(() => onclose());
</script>

<svelte:window
	onpointerdown={outside}
	onfocusin={outside}
	onkeydown={escape}
	onpagehide={onclose}
/>

{#snippet listing()}
	{#key selected}
		<div class="listing">
			{#if selected === 'bookmarks' && !items.length}
				<p class="empty">{copy.empty}</p>
			{:else if selected === 'bookmarks'}
				{#await import('$lib/bookmark-entries')}
					<p role="status">…</p>
				{:then { bookmarkEntries }}
					{#each bookmarkEntries(items, lang) as item (item.path)}
						<div class="saved-row">
							<a
								href={item.href}
								aria-current={where.path === item.path ? 'page' : undefined}
								data-sveltekit-reload
								onclick={followLink}
							>
								<span lang="la">{item.title}</span>
								{#if item.subtitle && item.subtitle !== item.title}<small>{item.subtitle}</small
									>{/if}
							</a>
							<button
								class="icon-action"
								type="button"
								aria-label={copy.remove + ' · ' + item.title}
								onclick={() => onremove(item.path)}><Icon name="bookmark" filled /></button
							>
						</div>
					{:else}
						<p class="empty">{copy.empty}</p>
					{/each}
				{:catch}
					<p role="status">{copy.failed}</p>
				{/await}
			{:else}
				{#if selected === 'mass'}
					<a
						class="mass-entry ordo"
						href={startOrdo ??
							(parent?.startsWith('/app/' + lang + '/ordo') ? parent : '/app/' + lang + '/ordo')}
						data-sveltekit-reload
						onclick={followLink}
					>
						<Icon name="lecta" size={25} />
						<span lang="la">Ordo Missæ</span>
						<small>{copy.order}</small>
						<Icon name="forward" size={19} />
					</a>
					<a
						class="mass-entry"
						href="/app/{lang}/formularium"
						data-sveltekit-reload
						onclick={followLink}
					>
						<Icon name="day" size={20} />
						<span>{M[lang].dayPicker.catalogTitle}</span>
						<Icon name="next" size={15} />
					</a>
				{/if}
				{#await import('$lib/catalog')}
					<p role="status">…</p>
				{:then library}
					{#each library.shelves(lang) as shelf (shelf.category)}
						{#if sections[selected].includes(shelf.category)}
							{#if (selected === 'prayers' || selected === 'mass') && shelf.category !== 'orationes'}
								<h3>{shelf.label[lang]}</h3>
							{/if}
							{#each shelf.texts as t (t.slug)}
								{@const path = '/' + shelf.category + '/' + t.slug}
								<a
									href={'/app/' + lang + path}
									aria-current={where.path === path ? 'page' : undefined}
									data-sveltekit-reload
									onclick={followLink}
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
	{/key}
{/snippet}

{#if desktop.current}
	<dialog bind:this={panel} open aria-label={copy[selected]} class="section-panel">
		<header>
			<h2>{copy[selected]}</h2>
			<button type="button" class="icon-action" aria-label={M[lang].close} onclick={onreturn}>
				<Icon name="close" />
			</button>
		</header>
		{@render listing()}
	</dialog>
{:else}
	<ReaderDialog {lang} title={copy.menu} placement="navigation" {onclose}>
		{#snippet actions()}
			<div class="shortcuts">
				<a
					class="icon-action"
					href="/app/{lang}"
					aria-label={M[lang].bookHome}
					title={M[lang].bookHome}
					data-sveltekit-reload
					onclick={followLink}><Icon name="home" size={20} /></a
				>
				<Search {lang} {onclose} />
			</div>
		{/snippet}
		{#if parent && parentLabel && !parent.startsWith('/app/' + lang + '/ordo') && !parent.endsWith('/formularium')}
			<a class="parent" href={parent} lang={parentLang} data-sveltekit-reload onclick={followLink}
				>{parentLabel}</a
			>
		{/if}
		<div class="sections">
			{#each keys as key (key)}
				<button type="button" aria-pressed={selected === key} onclick={() => onselect(key)}>
					<Icon name={categories[key]} size={20} />{copy[key]}
				</button>
			{/each}
		</div>
		{@render listing()}
	</ReaderDialog>
{/if}

<style>
	.section-panel {
		position: fixed;
		inset: 0 auto 0 var(--rail-width);
		z-index: 11;
		display: flex;
		flex-direction: column;
		width: min(23rem, 100vw - var(--rail-width) - 3rem);
		height: 100dvh;
		padding: 0;
		margin: 0;
		background: var(--surface);
		color: var(--ink);
		border: none;
		border-right: 1px solid var(--border);
		box-shadow: 12px 0 28px -20px rgb(0 0 0 / 28%);
		font: 500 min(0.85rem, 16px)/1.35 var(--ui);
	}
	.section-panel header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex: none;
		min-height: var(--bar-height);
		padding: 0 10px 0 22px;
		border-bottom: 1px solid var(--border);
	}
	.section-panel h2 {
		margin: 0;
		color: var(--ink);
		font:
			500 min(1.63rem, 30px)/1.1 'EB Garamond Variable',
			Georgia,
			serif;
		letter-spacing: -0.02em;
	}
	.section-panel .listing {
		height: auto;
		padding: 0.4rem 12px max(16px, env(safe-area-inset-bottom));
	}
	@media print {
		.section-panel {
			display: none;
		}
	}
	.parent,
	.sections {
		flex: none;
	}
	.shortcuts {
		display: flex;
		align-items: center;
		margin-inline-start: auto;
	}
	.shortcuts::after {
		content: '';
		height: 20px;
		width: 1px;
		margin-inline-start: 0.5rem;
		background: var(--border);
	}
	.parent {
		color: var(--rubric);
		text-decoration: none;
		padding: 10px 0;
	}
	.sections {
		display: grid;
		grid-template-columns: repeat(4, minmax(min-content, 1fr));
		margin: 0.4em 0 0.45em;
		border-bottom: 1px solid var(--border);
	}
	.sections button {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		position: relative;
		color: var(--ink-soft);
		background: none;
		appearance: none;
		border: none;
		font: 500 min(0.82rem, 16px)/1.3 var(--ui);
		/* Size each column to its label even inside a breakable prayer. */
		overflow-wrap: normal;
		min-height: 44px;
		padding: 8px 3px 12px;
		cursor: pointer;
	}
	.sections [aria-pressed='true'] {
		color: var(--rubric);
		font-weight: 620;
	}
	.sections [aria-pressed='true']::after {
		content: '';
		position: absolute;
		inset: auto 8% -1px;
		height: 2px;
		background: currentColor;
	}
	@media (hover: hover) {
		.sections button:hover {
			color: var(--rubric);
		}
	}
	.listing {
		/* Keep the section controls still when switching to a shorter list. */
		height: min(52dvh, 32rem);
		min-height: min(6rem, 26dvh);
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.empty {
		text-align: center;
		margin-block: 2rem;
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
	.listing .mass-entry {
		grid-template-columns: 26px minmax(0, 1fr) 20px;
		align-items: center;
		column-gap: 13px;
		padding: 14px 15px;
		min-height: 56px;
	}
	.mass-entry :global(svg) {
		color: var(--rubric);
		justify-self: center;
	}
	.listing .ordo {
		background: var(--word-wash);
		color: var(--word-ink);
		border-radius: 8px;
		border-bottom: 0;
		margin: 6px 0 2px;
		padding-block: 18px;
	}
	.listing .ordo:hover {
		box-shadow: inset 0 0 0 1px var(--accent);
	}
	.ordo :global(svg) {
		grid-row: 1 / 3;
	}
	.ordo :global(svg:last-child) {
		grid-column: 3;
	}
	.listing .ordo span {
		font-size: min(1.65rem, 30px);
	}
	.ordo small {
		grid-column: 2;
	}
	.saved-row {
		display: flex;
		align-items: center;
		gap: 6px;
		border-bottom: 1px solid var(--border);
	}
	.saved-row a {
		border: none;
		min-width: 0;
	}
	.saved-row button {
		color: var(--accent);
	}
</style>
