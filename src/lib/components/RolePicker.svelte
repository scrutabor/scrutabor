<script lang="ts">
	import { tick } from 'svelte';
	import type { MassForm } from '$lib/corpus';
	import { radiogroupKeydown } from '$lib/radio-nav';
	import { M, type Lang } from '$lib/i18n';
	import { MASS_FORMS, massForm } from '$lib/mass-form.svelte';
	import { ROLES, role, type Role } from '$lib/role.svelte';

	import Icon from './Icon.svelte';
	let {
		lang,
		kind = 'role',
		inline = false
	}: { lang: Lang; kind?: 'role' | 'mass'; inline?: boolean } = $props();
	let open = $state(false);
	let button = $state<HTMLButtonElement>();
	let root: HTMLDivElement;
	function dismiss(event: PointerEvent | FocusEvent) {
		if (open && event.target instanceof Node && !root.contains(event.target)) open = false;
	}
	async function toggle(event: MouseEvent) {
		open = !open;
		if (open && event.detail === 0) {
			await tick();
			group?.querySelector<HTMLButtonElement>('[aria-checked=true]')?.focus();
		}
	}
	function escape(event: KeyboardEvent) {
		if (open && event.key === 'Escape') {
			open = false;
			button?.focus({ preventScroll: true });
		}
	}
	const msgs = $derived(M[lang]);
	const isMass = $derived(kind === 'mass');
	const options = $derived<readonly string[]>(isMass ? MASS_FORMS : ROLES);
	const current = $derived(isMass ? massForm.value : role.value);
	const label = $derived(isMass ? msgs.massLabel : msgs.roleLabel);
	const word = $derived((o: string) =>
		isMass ? msgs.massForms[o as MassForm] : msgs.roles[o as Role]
	);
	const choose = (o: string) => (isMass ? massForm.set(o as MassForm) : role.set(o as Role));
	const labelId = $props.id();

	// The radiogroup contract, not only its costume (lib/radio-nav): one
	// tab stop, the arrows move the check — the promise arrow-nav yields
	// the arrow keys on, which this control wore for a while without
	// keeping.
	let group = $state<HTMLElement | undefined>();
	const onGroupKey = radiogroupKeydown({
		options: () => options,
		current: () => current,
		choose,
		group: () => group
	});
</script>

<svelte:window onpointerdown={dismiss} onfocusin={dismiss} onkeydown={escape} />
<div class="picker row" data-kind={kind} bind:this={root} class:inline>
	{#if !inline}
		<button
			type="button"
			class="picker-trigger"
			bind:this={button}
			aria-expanded={open}
			aria-controls={labelId + '-options'}
			onclick={toggle}
		>
			<Icon name={isMass ? massForm.value : 'role'} size={17} /><span
				class="current"
				data-reserve={isMass
					? msgs.reader.cantu
					: lang === 'pl'
						? msgs.reader.minister
						: msgs.reader.populus}>{msgs.reader[current]}</span
			><Icon name="down" size={14} />
		</button>
	{/if}
	<span class="label smallcaps" id={labelId}>{label}</span>
	<!-- Roving tabindex: the CHECKED radio inside carries tabindex 0,
	     which is the APG radiogroup pattern; the group itself is never a
	     tab stop. -->
	<!-- svelte-ignore a11y_interactive_supports_focus -->
	<div
		class="options"
		class:expanded={open}
		id={labelId + '-options'}
		role="radiogroup"
		aria-labelledby={labelId}
		bind:this={group}
		onkeydown={onGroupKey}
	>
		{#each options as r (r)}
			<button
				type="button"
				role="radio"
				aria-label={word(r)}
				aria-checked={current === r}
				tabindex={current === r ? 0 : -1}
				class="option"
				class:on={current === r}
				data-word={word(r)}
				onclick={() => {
					choose(r);
					if (!inline) {
						open = false;
						button?.focus({ preventScroll: true });
					}
				}}
			>
				<span class="slot">
					<span class="real">{word(r)}</span>
				</span>
			</button>
		{/each}
	</div>
</div>

<style>
	@media screen {
		.picker {
			position: relative;
			min-width: 0;
		}
		.picker:not(.inline) .label,
		.picker:not(.inline) .options:not(.expanded) {
			display: none;
		}
		button {
			font: inherit;
			min-height: 44px;
			background: none;
			border: 0;
			border-radius: 6px;
			color: inherit;
			cursor: pointer;
		}
		.picker-trigger {
			display: flex;
			align-items: center;
			gap: 6px;
			padding: 4px;
			line-height: 1.2;
		}
		.current {
			display: grid;
			text-align: start;
		}
		.current::after {
			content: attr(data-reserve);
			height: 0;
			overflow: hidden;
			visibility: hidden;
		}
		.picker-trigger :global(svg:first-child) {
			color: var(--accent);
		}
		.picker-trigger:hover,
		.option:hover {
			background: var(--wash);
		}
		.options {
			display: grid;
			gap: 4px;
		}
		.options.expanded {
			position: absolute;
			z-index: 5;
			right: 0;
			top: calc(100% + 2px);
			padding: 6px;
			background: var(--surface);
			width: max(100%, 10rem);
			border: 1px solid var(--border);
			border-radius: 10px;
			box-shadow: var(--shadow-float);
		}
		.label {
			display: block;
			font: 560 1em var(--ui);
			letter-spacing: normal;
			margin-block: 0.6em;
			text-transform: capitalize;
		}
		:global(.inline) + .inline {
			margin-top: 1.25em;
		}
		.inline .options {
			grid-auto-flow: column;
			grid-auto-columns: minmax(0, 1fr);
		}
		.option {
			padding: 0.35rem 0.7rem;
			overflow-wrap: anywhere;
			text-align: start;
		}
		.option::first-letter {
			text-transform: uppercase;
		}
		.inline .option {
			text-align: center;
			background: var(--rail);
			padding: 4px 2px;
			font-size: min(1em, 3.55vw);
		}
		.option.on {
			color: var(--rubric);
			font-weight: 620;
			background: var(--wash);
		}
		.inline .option.on {
			background: var(--surface);
			box-shadow: inset 0 0 0 1.5px var(--accent);
		}
	}
	@media print {
		.picker-trigger {
			display: none;
		}
	}
	@media print {
		/* A printed prayer needs to say which participation layer produced it,
		   but the unchosen radio options are controls, not content. Reduce each
		   picker to one small label/value pair; adjacent role and Mass pairs fit
		   on one line whenever the paper gives them room. */
		.options {
			display: inline-flex;
			margin: 0;
			border: 0;
		}

		.option:not(.on) {
			display: none;
		}

		.option.on {
			display: inline;
			padding: 0;
			background: none;
			font-size: 6.5pt;
			font-weight: 600;
			line-height: 1.1;
		}

		/* On the word itself, not the button: the screen rule colours .real
		   directly with the rubric, and a direct declaration beats any
		   inheritance — so without this the printed value came out dark
		   red where paper wants ink. */
		.option.on .real {
			color: var(--ink);
		}

		.slot,
		.real {
			position: static;
			display: inline;
		}

		.option + .option::before {
			display: none;
		}
	}
</style>
