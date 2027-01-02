<script lang="ts">
	import { portal, smallMark } from '$lib/assets/portal';

	let { size, heading = false }: { size: number; heading?: boolean } = $props();
</script>

<!-- The surrounding link or title supplies the name. Use the reading
     surface's colour scheme even when it differs from the system. -->
{#snippet mark()}
	<svg
		class="portal"
		width={size}
		height={size}
		viewBox="0 0 64 64"
		aria-hidden="true"
		fill="light-dark({portal.light.frame}, {portal.dark.frame})"
	>
		<path d={size <= smallMark ? portal.strong : portal.medium} />
		<path d={portal.diamond} />
		<path
			d={size <= smallMark ? portal.smallLetter : portal.letter}
			fill-rule="evenodd"
			fill="light-dark({portal.light.ink}, {portal.dark.ink})"
		/>
	</svg>
{/snippet}

{#if heading}
	<h1 class="smallcaps">{@render mark()}Doce Nos</h1>
{:else}
	{@render mark()}
{/if}

<style>
	svg {
		display: block;
		flex: none;
	}
	h1 {
		display: grid;
		justify-items: center;
		gap: 0.4em;
		margin-top: 0.5em;
		line-height: 1.1;
		text-indent: 0.08em;
	}
</style>
