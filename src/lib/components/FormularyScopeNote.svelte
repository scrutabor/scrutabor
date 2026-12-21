<script lang="ts">
	import { M, type Lang } from '$lib/i18n';

	let {
		lang,
		centered = false,
		collapsible = false
	}: { lang: Lang; centered?: boolean; collapsible?: boolean } = $props();
</script>

{#snippet scope()}
	<p class="formulary-scope" class:centered>{M[lang].formularyScope}</p>
{/snippet}
{#if collapsible}
	<details>
		<summary class="edition">{M[lang].reader.edition}</summary>
		{@render scope()}
	</details>
{:else}
	{@render scope()}
{/if}

<style>
	.edition {
		display: none;
	}
	@media screen {
		:global(.reading) .edition {
			display: flex;
			align-items: center;
			gap: 0.45em;
			min-height: 36px;
			font: 500 min(0.78rem, 15px) var(--ui);
			color: var(--ink-soft);
			background: transparent;
			padding: 0;
			border: none;
			cursor: pointer;
			margin-top: 0.25rem;
		}
		.edition::after {
			content: '';
			border-inline-end: 1px solid;
			border-bottom: 1px solid;
			width: 0.44em;
			height: 0.44em;
			transform: rotate(45deg) translateY(-2px);
		}
		details[open] .edition::after {
			transform: rotate(225deg);
		}
		:global(.reading) .edition:hover {
			color: var(--rubric);
		}
		.edition::-webkit-details-marker {
			display: none;
		}
		:global(.reading) .centered {
			margin: 0 0 0.65rem;
			font-size: 1rem;
		}
	}
	@media print {
		details::details-content {
			display: block;
			content-visibility: visible;
		}
	}
	.formulary-scope {
		margin: 1rem 0 0;
		color: var(--ink-soft);
		font-size: 0.85rem;
		line-height: 1.45;
		text-align: start;
	}
	.centered {
		max-inline-size: 42rem;
		margin-inline: auto;
	}
</style>
