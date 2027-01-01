<script lang="ts">
	import { tick } from 'svelte';
	import { M, type Lang } from '$lib/i18n';
	import { ORDO, movementNeighbors, type OrdoMovement } from '$lib/ordo';
	import { dayHref } from '$lib/proper.svelte';
	import ReaderDialog from './ReaderDialog.svelte';
	import Icon from './Icon.svelte';
	type Part = { id: string; title: string; language: string };
	let { lang, movement, parts }: { lang: Lang; movement: OrdoMovement; parts: Part[] } = $props();
	const neighbors = $derived(movementNeighbors(movement.id));
	const label = $derived(M[lang].reader.order);
	let active = $state(0);
	let open = $state(false);
	function element(part: Part) {
		return document.getElementById('part-' + part.id);
	}
	// At the end of the document several short sections can fit in the viewport.
	// Keep the explicit choice until the reader scrolls again.
	let landed: { id: string; y: number } | undefined;
	function measure() {
		if (landed && landed.y === window.scrollY) {
			const selected = parts.findIndex((p) => p.id === landed?.id);
			if (selected !== -1) {
				active = selected;
				return;
			}
		}
		landed = undefined;
		if (
			window.scrollY > 0 &&
			window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1
		) {
			active = Math.max(0, parts.length - 1);
			return;
		}
		const top = document.querySelector('.book-top')?.getBoundingClientRect().bottom ?? 0;
		let index = 0;
		for (const [i, part] of parts.entries()) {
			const node = element(part);
			if (!node || node.getBoundingClientRect().top > top + 24) break;
			index = i;
		}
		active = index;
	}
	$effect(() => {
		const root = parts.length && element(parts[0])?.closest('main');
		if (!root) return;
		const observer = new ResizeObserver(measure);
		observer.observe(root);
		measure();
		return () => observer.disconnect();
	});
	async function jump(part: Part) {
		open = false;
		await tick();
		const target = element(part);
		if (!target) return;
		target.scrollIntoView({ block: 'start' });
		landed = { id: part.id, y: window.scrollY };
		const heading = target.querySelector<HTMLElement>('.part-title');
		if (heading) {
			if (!heading.matches('a[href]')) heading.tabIndex = -1;
			heading.focus({ preventScroll: true });
		}
		measure();
	}
	const href = (id: string) => dayHref('/app/' + lang + '/ordo/' + id);
</script>

<svelte:window onscroll={measure} onpagehide={() => (open = false)} />
{#snippet arrow(icon: 'back' | 'forward', part: Part | undefined, other: OrdoMovement | undefined)}
	{#if part}
		<button type="button" class="step" onclick={() => jump(part)}>
			<Icon name={icon} size={19} /><span lang={part.language}>{part.title}</span>
		</button>
	{:else if other}
		<a class="step" href={href(other.id)}>
			<Icon name={icon} size={19} /><span lang="la">{other.title}</span>
		</a>
	{:else}<span></span>{/if}
{/snippet}
<nav class="order requires-script" aria-label={label}>
	<div class="order-inner">
		{@render arrow('back', parts[active - 1], neighbors.prev)}
		<button
			type="button"
			class="order-button"
			aria-haspopup="dialog"
			aria-expanded={open}
			aria-label={label + ' · ' + movement.label[lang]}
			onclick={() => (open = true)}
		>
			<Icon name="order" size={18} /><span>{movement.label[lang]}</span><Icon name="up" size={14} />
		</button>
		{@render arrow('forward', parts[active + 1], neighbors.next)}
	</div>
</nav>
{#if open}
	<ReaderDialog {lang} title={label} placement="bottom" onclose={() => (open = false)}>
		<div class="order-sections">
			{#each ORDO as m (m.id)}
				{#if m.id === movement.id}
					<strong><span>{m.label[lang]}</span></strong>
					{#each parts as part, i (part.id)}
						<button
							type="button"
							lang={part.language}
							aria-current={i === active ? 'location' : undefined}
							onclick={() => jump(part)}>{part.title}</button
						>
					{/each}
				{:else}
					<a href={href(m.id)} data-sveltekit-reload
						><span>{m.label[lang]}</span><Icon name="forward" size={15} /></a
					>
				{/if}
			{/each}
		</div>
	</ReaderDialog>
{/if}

<style>
	.order {
		position: fixed;
		inset: auto 0 0 var(--rail-width);
		background: var(--bg);
		border-top: 1px solid var(--border);
		padding: 5px var(--reader-gutter) calc(5px + env(safe-area-inset-bottom));
		z-index: 5;
	}
	.order-inner {
		display: grid;
		align-items: center;
		gap: 12px;
		grid-template-columns: 1fr minmax(auto, 50%) 1fr;
		max-width: 68rem;
		margin: auto;
	}
	button,
	a,
	strong {
		display: flex;
		align-items: center;
		gap: 10px;
		cursor: pointer;
		text-decoration: none;
		border: none;
		background: none;
		min-height: 44px;
		font: inherit;
		color: inherit;
		padding: 0;
		text-align: start;
	}
	button:hover,
	a:hover,
	.order-button,
	strong,
	button[aria-current] {
		color: var(--rubric);
	}
	.order-button {
		font: 600 min(0.84rem, 16px)/1.2 var(--ui);
		justify-content: center;
		text-align: center;
	}
	.order-button span::first-letter,
	.order-sections span::first-letter {
		text-transform: uppercase;
	}
	.order :global(svg) {
		flex: none;
	}
	.step {
		color: var(--ink-soft);
		min-width: 0;
		font-size: min(1.05rem, 21px);
	}
	.step:last-child {
		flex-direction: row-reverse;
		text-align: end;
	}
	.step span {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.order-sections a,
	strong {
		font-weight: 600;
		justify-content: space-between;
		border-top: 1px solid var(--border);
	}
	.order-sections :first-child {
		border-top: none;
	}
	.order-sections strong {
		cursor: auto;
	}
	.order-sections button {
		padding-inline-start: 1rem;
		width: 100%;
		font:
			500 1.15rem/1.25 'EB Garamond Variable',
			Georgia,
			serif;
	}
	.order-sections button[aria-current] {
		font-weight: 620;
		background: var(--wash);
		border-radius: 5px;
	}
	@media (max-width: 649px) {
		.order {
			padding-inline: 10px;
		}
		.order-inner {
			grid-template-columns: 44px minmax(0, 1fr) 44px;
		}
		.step {
			justify-content: center;
		}
		.step span {
			position: absolute;
			clip-path: inset(50%);
			width: 1px;
			height: 1px;
		}
	}
	@media print {
		.order {
			display: none;
		}
	}
</style>
