<script lang="ts">
	import Brand from '$lib/components/Brand.svelte';
	import { LANGS, M } from '$lib/i18n';
</script>

<!-- The root is not a page, it is a router: pick the reader's language
     and get out of the way. The script element below is prerendered into
     <head> so it runs before first paint — the only way a static site
     can redirect without a flash or a backend. Order of trust: the
     stored choice (maintained by the language layouts on every visit),
     then the browser's ordered language list, then English. The body is
     the fallback for no-JS readers and crawlers — and per the brand
     rule, it says the same thing in both languages, side by side. -->
<svelte:head>
	<title>Doce Nos</title>
	<link rel="alternate" hreflang="en" href="https://docenos.org/en" />
	<link rel="alternate" hreflang="pl" href="https://docenos.org/pl" />
	<link rel="alternate" hreflang="x-default" href="https://docenos.org/en" />
	<script>
		// jscpd:ignore-start — one detection rule, two routers: this script
		// is kept deliberately in step with routes/app/+page.svelte, which
		// differs only in where it sends the reader.
		(function () {
			var pick = 'en';
			try {
				var stored = localStorage.getItem('docenos-lang');
				if (stored === 'pl' || stored === 'en') {
					pick = stored;
				} else {
					var prefs = navigator.languages || [navigator.language || ''];
					for (var i = 0; i < prefs.length; i++) {
						var base = String(prefs[i]).toLowerCase().split('-')[0];
						if (base === 'pl' || base === 'en') {
							pick = base;
							break;
						}
					}
				}
			} catch (e) {
				/* storage blocked: fall through to English */
			}
			// jscpd:ignore-end
			location.replace('/' + pick + location.search + location.hash);
		})();
	</script>
</svelte:head>

<!-- jscpd:ignore-start — the no-JS fallback the two routers share: same
     cards, same order, different hrefs. Named rather than merged; a shared
     component would put a hydrating dependency under a page whose whole
     job is to run before hydration. -->
<div class="page centered landing">
	<main>
		<Brand size={56} heading />
		<p class="motto" lang="la">„Domine, doce nos orare.”</p>
		<div class="langs">
			{#each LANGS as lang (lang)}
				<a class="lang-card" href="/{lang}" {lang}>
					<span class="card-title">{M[lang].langName}</span>
					<span class="card-note">{M[lang].tagline}</span>
				</a>
			{/each}
		</div>
	</main>
</div>
<!-- jscpd:ignore-end -->

<!-- Styles: the brand furniture (.motto, .langs, .lang-card, .card-title,
     .card-note) is shared with the app router at /app/ and lives in
     app.css — the two routers must stay the same object. -->
