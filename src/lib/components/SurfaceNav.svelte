<script lang="ts">
	import LangMenu from './LangMenu.svelte';
	import BookNav from './BookNav.svelte';
	import ReadingPreferences from './ReadingPreferences.svelte';
	import type { Lang } from '$lib/i18n';
	let { lang, base = '/app' }: { lang: Lang; base?: string } = $props();
</script>

{#if base === '/app'}<BookNav {lang} />
{:else}
	<nav><LangMenu {lang} {base} letters /><ReadingPreferences {lang} /></nav>
{/if}
