<script lang="ts">
	import { M, type Lang } from '$lib/i18n';
	import { role } from '$lib/role.svelte';
	import { massForm } from '$lib/mass-form.svelte';
	import Icon from './Icon.svelte';
	import RolePicker from './RolePicker.svelte';
	import ReaderDialog from './ReaderDialog.svelte';
	import type { Snippet } from 'svelte';
	let {
		lang,
		hasRoleChoice,
		hasMassFormChoice,
		day
	}: {
		lang: Lang;
		hasRoleChoice: boolean;
		hasMassFormChoice: boolean;
		day?: Snippet;
	} = $props();
	const copy = $derived(M[lang].reader);
	const summary = $derived(
		[hasRoleChoice ? copy[role.value] : '', hasMassFormChoice ? copy[massForm.value] : '']
			.filter(Boolean)
			.join(' · ')
	);
	let open = $state(false);
	function close() {
		open = false;
	}
</script>

{#snippet pickers(inline: boolean)}
	{#if hasRoleChoice}<RolePicker {lang} {inline} />{/if}
	{#if hasMassFormChoice}<RolePicker {lang} {inline} kind="mass" />{/if}
{/snippet}
{#if day || summary}
	<div class="help-row">
		<div class="mass-tools tabella requires-script" class:dated={!!day}>
			{@render day?.()}
			<div class="desktop-pickers">{@render pickers(false)}</div>
			{#if summary}
				<button
					type="button"
					class="mass-settings"
					aria-label={copy.massSettings + ' · ' + summary}
					aria-haspopup="dialog"
					onclick={() => (open = true)}
				>
					<span>{summary}</span><Icon name="controls" size={18} />
				</button>
			{/if}
		</div>
	</div>
	{#if open}
		<ReaderDialog {lang} title={copy.massSettings} onclose={close}>
			{@render pickers(true)}
			{#snippet footer()}<button type="button" class="done" onclick={close}>{copy.done}</button
				>{/snippet}
		</ReaderDialog>
	{/if}
{/if}

<style>
	.desktop-pickers {
		display: contents;
	}
	.mass-settings {
		display: none;
	}
	.done {
		font: inherit;
		color: var(--bg);
		background: var(--accent);
		border: 0;
		border-radius: 6px;
		padding: 0.65em 1.45em;
		margin-left: auto;
		min-height: 44px;
		cursor: pointer;
	}
	@media screen {
		.help-row {
			display: contents;
		}
		.mass-tools {
			display: flex;
			align-items: center;
			gap: clamp(6px, 1.3vw, 20px);
			padding-block: 5px;
			border-bottom: 1px solid var(--border);
			margin-bottom: 1.3rem;
			font: 500 min(0.84rem, 15px)/1.3 var(--ui);
		}
		.desktop-pickers {
			display: flex;
			align-items: center;
			gap: 0.65em;
		}
		.desktop-pickers :global(.picker + .picker) {
			border-left: 1px solid var(--border);
			padding-left: 0.6em;
		}
		.desktop-pickers :global(.picker:first-child .options) {
			left: 0;
			right: auto;
		}
		.dated .desktop-pickers :global(.picker:first-child .options) {
			left: auto;
			right: 0;
		}
	}
	@media screen and (max-width: 649px) {
		.mass-tools {
			display: grid;
			grid-template-columns: 1fr;
			gap: 0;
			position: relative;
			align-items: center;
			margin-bottom: 1rem;
		}
		.desktop-pickers {
			display: none;
		}
		.mass-settings {
			color: var(--ink);
			font: inherit;
			display: flex;
			align-items: center;
			text-align: start;
			justify-content: space-between;
			gap: 5px;
			border: 0;
			background: none;
			min-height: 44px;
			cursor: pointer;
			padding: 0;
		}
		.dated .mass-settings {
			color: var(--ink-soft);
			font-weight: 430;
			font-size: 0.94em;
			min-height: 28px;
			padding-inline-start: calc(1.65rem + 1px);
		}
		.dated :global(.picker.day) {
			margin-right: 44px;
		}
		.dated :global(.picker.day .day-open) {
			/* Leave room for a two-line feast name while the calendar resolves. */
			min-height: max(28px, 2.5em);
		}
		.dated .mass-settings :global(svg) {
			position: absolute;
			right: 0;
			top: calc(50% - 22px);
			width: 44px;
			height: 44px;
			padding: 12px;
		}
	}
</style>
