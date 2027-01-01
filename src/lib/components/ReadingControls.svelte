<script lang="ts">
	import type { Snippet } from 'svelte';
	import HelpLevels, { initialHelp } from './HelpLevels.svelte';
	import MassControls from './MassControls.svelte';
	import Icon from './Icon.svelte';
	import { M, type Lang } from '$lib/i18n';
	let {
		lang,
		title,
		subtitle,
		value = $bindable(initialHelp()),
		hasRoleChoice,
		hasMassFormChoice,
		aboutOpen,
		onabout,
		day,
		paired = true
	}: {
		lang: Lang;
		title: string;
		subtitle?: string;
		value?: number;
		hasRoleChoice: boolean;
		hasMassFormChoice: boolean;
		aboutOpen?: boolean;
		onabout?: (event: MouseEvent) => void;
		day?: Snippet;
		paired?: boolean;
	} = $props();
	const copy = $derived(M[lang].reader);
</script>

<MassControls {lang} {hasRoleChoice} {hasMassFormChoice} {day} />
<div class="reader-head">
	<div
		class="titles"
		class:paired={value === 2 && paired && !!subtitle}
		class:with-info={!!onabout}
	>
		<span class="language">{copy.latin}</span>
		<h1 lang="la">{title}</h1>
		{#if subtitle}
			<span class="language">{M[lang].langName}</span>
			<p class="subtitle">{subtitle}</p>
		{/if}
		{#if onabout}<button
				type="button"
				class="about-pill icon-action"
				aria-label={M[lang].aboutLabel}
				aria-expanded={aboutOpen}
				onclick={onabout}><Icon name="help" size={19} /></button
			>{/if}
	</div>
</div>
<div class="reader-tabs requires-script"><HelpLevels tabs {lang} bind:value /></div>

<style>
	.language {
		display: none;
	}
	@media screen {
		.reader-head {
			container: heading / inline-size;
		}
		.titles {
			display: grid;
			grid-template-columns: minmax(0, 1fr);
			position: relative;
			overflow-wrap: anywhere;
			letter-spacing: -0.02em;
		}
		.titles h1,
		.subtitle {
			margin: 0;
			text-align: start;
		}
		.titles h1 {
			font-size: clamp(1.95rem, 3.8vw, 2.52rem);
			font-weight: 500;
			line-height: 1.13;
		}
		/* Keep Catechumenórum whole even with large type on a narrow phone. */
		@container heading (max-width:15rem) {
			.titles:not(.with-info) h1 {
				font-size: 13cqi;
			}
		}
		.subtitle::first-letter {
			text-transform: uppercase;
		}
		.subtitle {
			font-size: 1.14rem;
			color: var(--ink-soft);
			margin-top: 0.22em;
			letter-spacing: normal;
			line-height: 1.2;
		}
		.with-info h1,
		.with-info .subtitle {
			padding-right: 2.5rem;
		}
		.about-pill {
			color: var(--ink-soft);
			position: absolute;
			grid-row: 1 / 2;
			top: 50%;
			transform: translateY(-50%);
			right: -10px;
		}
		.about-pill:hover {
			color: var(--ink);
		}
		.reader-tabs {
			margin-top: 0.9rem;
			container: help / inline-size;
			background: var(--bg);
			z-index: 3;
		}
		@media (min-width: 650px) {
			@container heading (min-width:31rem) {
				.paired {
					grid-template-columns: repeat(2, minmax(0, 1fr));
					column-gap: var(--column-gap);
					align-items: baseline;
				}
				.paired .subtitle {
					font:
						500 clamp(1.95rem, 3.8vw, 2.52rem)/1.13 'EB Garamond Variable',
						Georgia,
						serif;
					letter-spacing: -0.02em;
					color: var(--ink);
					margin: 0;
				}
				.paired .language {
					display: block;
					grid-row: 1;
					color: var(--rubric);
					text-transform: uppercase;
					font: 600 0.7rem/1.3 var(--ui);
					letter-spacing: 0.135em;
					margin-bottom: 0.6em;
				}
				.paired .about-pill {
					grid-row: 2 / 3;
				}
				.paired h1 {
					padding-right: 0;
				}
			}
		}
	}
	@media print {
		.about-pill,
		.reader-tabs {
			display: none;
		}
	}
</style>
