<script module lang="ts">
	import { readStored } from '$lib/storage';

	/** The stored reading mode, clamped — read at component INIT, not at
	 * mount: mounted-later reads made every page render the interlinear
	 * first and swap after, a whole-text flash once the bare modes got
	 * their own scale (owner, 2026-08-21). Exported for the pages that
	 * hold the mode as their own state and bind it here. */
	export function initialHelp(): number {
		const raw = readStored('scrutabor-help');
		const stored = raw === null ? NaN : Number(raw);
		return Number.isInteger(stored) ? Math.max(0, Math.min(stored, 2)) : 1;
	}
</script>

<script lang="ts">
	import Icon from './Icon.svelte';
	const modes = ['latin', 'study', 'paired'] as const;
	import { M, type Lang } from '$lib/i18n';
	import { radiogroupKeydown } from '$lib/radio-nav';
	import { writeStored } from '$lib/storage';

	// The fallback is the stored mode itself, read at init (above) — the
	// Ordo index renders this control unbound, and every bound page passes
	// the same initialHelp(), so there is exactly one first render.
	let {
		lang,
		value = $bindable(initialHelp()),
		tabs = false
	}: { lang: Lang; value?: number; tabs?: boolean } = $props();

	const LEVELS = [0, 2, 1] as const;

	function choose(level: number) {
		value = level;
		writeStored('scrutabor-help', String(value));
		// the pre-paint stamp stays LIVE, so mode-aware page CSS (the
		// specimen's ink-equal panel seam, app.css) follows the control
		document.documentElement.dataset.help = String(value);
	}

	let group = $state<HTMLElement | undefined>();
	const onGroupKey = radiogroupKeydown({
		options: () => LEVELS,
		current: () => value as 0 | 1 | 2,
		choose,
		group: () => group
	});
</script>

<div class="help row">
	<span class="label smallcaps" id="help-label">{M[lang].levelsLabel}</span>
	<!-- Roving tabindex, as in RolePicker: the checked radio is the one
	     tab stop and the arrows move the check (lib/radio-nav). -->
	<!-- svelte-ignore a11y_interactive_supports_focus -->
	<div
		class="options"
		role="radiogroup"
		aria-labelledby="help-label"
		bind:this={group}
		onkeydown={onGroupKey}
	>
		{#each LEVELS as level (level)}
			<button
				type="button"
				role="radio"
				aria-label={tabs ? M[lang].reader[modes[level]] : M[lang].levels[level]}
				aria-checked={value === level}
				tabindex={value === level ? 0 : -1}
				class="option"
				class:on={value === level}
				data-level={level}
				onclick={() => choose(level)}
			>
				{#if tabs}<span class="mode-tab" aria-hidden="true"
						><Icon name={modes[level]} size={16} />{M[lang].reader[modes[level]]}</span
					>
				{:else}<span class="slot">
						<span class="ghost" aria-hidden="true">{M[lang].levels[level]}</span>
						<span class="real">{M[lang].levels[level]}</span>
					</span>{/if}
			</button>
		{/each}
	</div>
</div>

<style>
	.mode-tab {
		display: none;
	}
	.options {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		font-size: 1rem;
	}
	@container help (max-width:26rem) {
		.options {
			font-size: min(0.9rem, 6.25cqi);
			justify-content: safe center;
			flex-wrap: nowrap;
		}
	}
	@media screen {
		:global(.reader-tabs) .label {
			display: none;
		}
		:global(.reader-tabs) .options {
			gap: clamp(12px, 3.1cqi, 30px);
			justify-content: start;
			flex-wrap: nowrap;
			border-bottom: 1px solid var(--border);
		}
		:global(.reader-tabs) .option {
			background: none;
			border: none;
			color: var(--ink-soft);
			padding: 0 2px;
			cursor: pointer;
			min-height: 44px;
			font: 500 min(0.85rem, 16px)/1.1 var(--ui);
			position: relative;
		}
		:global(.reader-tabs) .option:hover,
		.option.on {
			color: var(--rubric);
		}
		:global(.reader-tabs) .option.on {
			font-weight: 620;
		}
		:global(.reader-tabs) .option.on::after {
			content: '';
			position: absolute;
			inset: auto 0 -1px;
			height: 2px;
			background: var(--accent);
		}
		:global(.reader-tabs) .mode-tab {
			display: flex;
			gap: 0.45em;
			align-items: center;
		}
		@container help (max-width:380px) {
			:global(.reader-tabs) .options {
				gap: 2px;
				justify-content: space-between;
			}
			:global(.reader-tabs) .option {
				font-size: min(0.83rem, 4cqi);
			}
			:global(.reader-tabs) .mode-tab {
				gap: 4px;
			}
		}
		@container help (max-width:325px) {
			.mode-tab :global(svg) {
				display: none;
			}
		}
	}
</style>
