<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { M, type Lang } from '$lib/i18n';
	import Icon from './Icon.svelte';
	let {
		lang,
		title,
		actions,
		children,
		footer,
		onclose,
		placement = 'center'
	}: {
		lang: Lang;
		title: string;
		actions?: Snippet;
		children: Snippet;
		footer?: Snippet;
		onclose: () => void;
		placement?: 'preferences' | 'center' | 'bottom' | 'navigation';
	} = $props();
	let frame: HTMLDialogElement;
	const heading = $props.id();
	onMount(() => {
		const opener = document.activeElement;
		frame.showModal();
		return () => {
			frame.close();
			if (opener instanceof HTMLElement && opener.isConnected)
				opener.focus({ preventScroll: true });
		};
	});
	function backdrop(event: MouseEvent) {
		if (event.target !== frame) return;
		const r = frame.getBoundingClientRect();
		if (
			event.clientX < r.left ||
			event.clientX > r.right ||
			event.clientY < r.top ||
			event.clientY > r.bottom
		)
			onclose();
	}
</script>

<dialog
	bind:this={frame}
	aria-labelledby={heading}
	class="reader-dialog {placement}"
	oncancel={onclose}
	onpointerdown={backdrop}
>
	<header>
		<h2 id={heading}>{title}</h2>
		{@render actions?.()}
		<button type="button" class="icon-action" aria-label={M[lang].close} onclick={onclose}
			><Icon name="close" /></button
		>
	</header>
	<div class="dialog-body">{@render children()}</div>
	{#if footer}<footer>{@render footer()}</footer>{/if}
</dialog>

<style>
	dialog {
		--inset: min(1.35rem, 5vw);
		font: 500 min(0.85rem, 16px)/1.35 var(--ui);
		background: var(--surface);
		color: var(--ink);
		padding: 0;
		width: min(30rem, 100% - 2rem);
		max-width: 100%;
		max-height: calc(100dvh - 2rem);
		overflow: hidden;
		border: 1px solid var(--border);
		border-radius: 14px;
		box-shadow:
			0 12px 55px -10px rgb(0 0 0 / 24%),
			var(--shadow-float);
	}
	dialog[open] {
		display: flex;
		flex-direction: column;
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 15%);
	}
	.preferences::backdrop {
		background: transparent;
	}
	header,
	footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		flex-shrink: 0;
	}
	header {
		border-bottom: 1px solid var(--border);
		padding: 0.7em 0.8em 0.7em var(--inset);
	}
	h2 {
		color: inherit;
		text-align: start;
		font:
			500 min(1.7rem, 7.4vw)/1.1 'EB Garamond Variable',
			Georgia,
			serif;
		letter-spacing: -0.02em;
		margin: 0;
		overflow-wrap: anywhere;
	}
	dialog:not(.navigation) h2 {
		transform: translateY(-0.075em);
	}
	footer {
		border-top: 1px solid var(--border);
		padding: 0.75em var(--inset);
	}
	.dialog-body {
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 1.2em var(--inset) 0.85em;
		min-height: 0;
	}
	.navigation .dialog-body {
		display: flex;
		flex-direction: column;
		padding-top: 0;
	}
	.preferences {
		width: min(22.5rem, 100% - 2rem);
		margin: max(10px, min(3.5rem, 9vh)) 1rem auto auto;
		max-height: calc(100dvh - 12vh - 1rem);
	}
	.bottom {
		margin-bottom: 1rem;
	}
	@media screen and (max-width: 649px) {
		dialog {
			width: 100%;
			margin: auto 0 0;
			max-height: calc(100dvh - 1rem);
			border-radius: 1rem 1rem 0 0;
			--inset: 16px;
			padding-bottom: env(safe-area-inset-bottom);
		}
		.preferences,
		.bottom {
			width: 100%;
			margin: auto 0 0;
			max-height: calc(100dvh - 1rem);
		}
		header,
		footer {
			padding-block: 0.45em;
		}
		.dialog-body {
			padding-block: 1em 0.55em;
		}
	}
	@media print {
		dialog[open] {
			display: none;
		}
	}
</style>
