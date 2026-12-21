<script lang="ts">
	import { M, type Lang } from '$lib/i18n';
	import { reading, changeReading, appearances, spacings, ORDER, STEPS } from '$lib/reading.svelte';
	import ReaderDialog from './ReaderDialog.svelte';
	import Icon from './Icon.svelte';
	let { lang }: { lang: Lang } = $props();
	const copy = $derived(M[lang].reader);
	let open = $state(false);
	function close() {
		open = false;
	}
</script>

<button
	type="button"
	class="preferences-button icon-action requires-script"
	aria-label={copy.preferences}
	aria-haspopup="dialog"
	aria-expanded={open}
	onclick={() => (open = true)}><span class="aa">Aa</span></button
>
{#if open}
	<ReaderDialog {lang} title={copy.preferences} placement="preferences" onclose={close}>
		<fieldset>
			<legend>{copy.appearance}</legend>
			<div class="choices">
				{#each appearances as a (a)}
					<button
						type="button"
						aria-pressed={a === reading.appearance}
						onclick={() => changeReading({ appearance: a })}
						><Icon name={a} size={16} />{copy[a]}</button
					>
				{/each}
			</div>
		</fieldset>
		<fieldset>
			<legend>{copy.size}</legend>
			<div class="choices">
				{#each ORDER as s (s)}
					<button
						type="button"
						aria-pressed={s === reading.size}
						onclick={() => changeReading({ size: s })}>{STEPS[s]}</button
					>
				{/each}
			</div>
		</fieldset>
		<fieldset>
			<legend>{copy.spacing}</legend>
			<div class="choices">
				{#each spacings as s (s)}
					<button
						type="button"
						aria-pressed={s === reading.spacing}
						onclick={() => changeReading({ spacing: s })}>{copy[s]}</button
					>
				{/each}
			</div>
		</fieldset>
		<button
			type="button"
			class="numbers"
			role="switch"
			aria-checked={reading.numbers}
			onclick={() => changeReading({ numbers: !reading.numbers })}
			>{copy.numbers}<span></span></button
		>
		{#snippet footer()}
			<button type="button" class="reset" onclick={() => changeReading()}>{copy.defaults}</button>
			<button type="button" class="done" onclick={close}>{copy.done}</button>
		{/snippet}
	</ReaderDialog>
{/if}

<style>
	.aa {
		transform: translateY(0.03em);
	}
	.preferences-button {
		font:
			500 min(1.4rem, 25px)/1 'EB Garamond Variable',
			Georgia,
			serif;
		letter-spacing: -0.04em;
	}
	fieldset {
		border: none;
		margin: 0;
		padding: 0;
		min-width: 0;
	}
	fieldset + fieldset {
		margin-top: 1.2em;
	}
	legend {
		padding: 0 0 0.55em;
		font-weight: 570;
	}
	.choices {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 6px;
	}
	button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 44px;
		background: transparent;
		border: 0;
		border-radius: 7px;
		cursor: pointer;
		font: inherit;
		color: inherit;
		padding: 0;
	}
	.choices button {
		background: var(--rail);
		min-width: 0;
		overflow-wrap: anywhere;
		font-size: min(1em, 3.8vw);
	}
	.choices button:hover,
	.reset:hover {
		background: var(--wash);
	}
	.choices button[aria-pressed='true'] {
		background: var(--surface);
		color: var(--rubric);
		font-weight: 620;
		box-shadow: 0 0 0 1.5px var(--accent) inset;
	}
	.numbers {
		width: 100%;
		margin-top: 0.55em;
		justify-content: space-between;
	}
	.numbers span {
		display: flex;
		width: 34px;
		padding: 3px;
		border-radius: 20px;
		background: #717171;
	}
	.numbers span::after {
		content: '';
		width: 16px;
		height: 16px;
		border-radius: 50%;
		background: white;
	}
	.numbers[aria-checked='true'] span {
		background: var(--accent);
		justify-content: flex-end;
	}
	.numbers[aria-checked='true'] span::after {
		background: var(--bg);
	}
	.reset {
		padding: 0 8px;
		margin-left: -8px;
	}
	.done {
		padding: 0 1.5em;
		color: var(--bg);
		background: var(--accent);
	}
	.done:hover {
		background: var(--rubric);
	}
	@media (max-width: 360px) {
		.choices button {
			gap: 3px;
		}
	}
	@media (forced-colors: active) {
		.choices button[aria-pressed='true'],
		.numbers span {
			border: 2px solid Highlight;
		}
		.numbers span::after {
			background: ButtonText;
		}
	}
</style>
