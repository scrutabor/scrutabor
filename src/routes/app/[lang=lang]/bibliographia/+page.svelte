<script lang="ts">
	import {
		loadBibliographySource,
		type BibliographyDetailGroup,
		type BibliographyRole,
		type BibliographySectionId,
		type BibliographySource,
		type BibliographyUse
	} from '$lib/bibliography';
	import PageNav from '$lib/components/PageNav.svelte';
	import ContentLoader from '$lib/components/ContentLoader.svelte';
	import { M, type Lang } from '$lib/i18n';
	import { bindProse } from '$lib/polish';

	let { data } = $props();
	const sections = $derived(data.sections);
	const lang = $derived(data.lang as Lang);
	const msgs = $derived(M[lang]);
	let details = $state<Record<string, BibliographyDetailGroup[] | undefined>>({});
	let loading = $state<Record<string, boolean>>({});
	let failed = $state<Record<string, boolean>>({});
	const polishCount = (n: number, one: string, few: string, many: string) =>
		n === 1
			? one
			: n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
				? `${n} ${few}`
				: `${n} ${many}`;

	const copy = $derived(
		lang === 'pl'
			? {
					lead: 'Rozwiń pozycję, aby przejść do cytowanego miejsca i zobaczyć, gdzie je przywołujemy.',
					sections: {
						latin_textual_sources: {
							title: 'Łacińskie świadectwa tekstu',
							note: 'Wydania, z których pochodzi łaciński tekst lub które służą do porównania jego wariantów.'
						},
						wording_witnesses: {
							title: 'Źródła przekładów',
							note: 'Wydania wykorzystane przy przekładzie lub przywołane dla porównania brzmienia.'
						},
						official_documents_and_liturgical_history: {
							title: 'Dokumenty urzędowe i historia liturgii',
							note: 'Dokumenty objaśniające naukę Kościoła, pochodzenie modlitw i ich użycie w liturgii.'
						},
						scripture_language_and_scholarship: {
							title: 'Pismo Święte, język i opracowania',
							note: 'Wydania Biblii, słowniki i opracowania przywołane w objaśnieniach.'
						}
					} satisfies Record<BibliographySectionId, { title: string; note: string }>,
					roles: {
						official_text: 'świadectwo tekstu łacińskiego',
						direct_approved_print: 'świadectwo tekstu łacińskiego',
						corroborating_latin_witness: 'porównawcze świadectwo łacińskie',
						derived_digital_collation_aid: 'pomocnicza transkrypcja cyfrowa',
						historical_wording_basis: 'podstawa przekładu',
						historical_wording_comparator: 'przekład do porównania',
						official_liturgical_context: 'kontekst doktrynalny lub liturgiczny',
						scripture_text: 'świadectwo tekstu biblijnego',
						rubric_control: 'rubryki liturgiczne',
						liturgical_history: 'historia liturgii',
						quotation_control: 'weryfikacja cytatu',
						lexical_support: 'objaśnienie słownikowe',
						grammatical_support: 'objaśnienie gramatyczne',
						semantic_comparator: 'porównanie znaczenia',
						search_aid: 'pomoc w wyszukiwaniu'
					} satisfies Record<BibliographyRole, string>,
					texts: (n: number) => polishCount(n, '1 tekst', 'teksty', 'tekstów'),
					lemmas: (n: number) => polishCount(n, '1 hasło', 'hasła', 'haseł'),
					uses: (n: number) => polishCount(n, '1 odwołanie', 'odwołania', 'odwołań'),
					textReference: 'tekst',
					word: 'objaśnienie słowa',
					lemma: 'hasło słownikowe',
					verse: (n?: number) => (n ? `werset ${n}` : 'wskazany werset'),
					verses: (first?: number, last?: number) =>
						first && last ? `wersety ${first}–${last}` : 'wskazane wersety',
					loading: 'Wczytywanie odwołań do źródła…',
					failed:
						'Nie udało się wczytać odwołań do źródła. Odśwież stronę i otwórz tę pozycję ponownie.',
					typeface: [
						'Wydanie złożono krojem EB Garamond (Georg Duffner, Octavio Pardo), udostępnionym na licencji ',
						'.'
					]
				}
			: {
					lead: 'Open an entry to find the source passage and see where it is cited.',
					sections: {
						latin_textual_sources: {
							title: 'Latin textual witnesses',
							note: 'Editions used for the Latin text or for comparison with other readings.'
						},
						wording_witnesses: {
							title: 'Sources for the translations',
							note: 'Editions used in preparing the translations or cited to compare their wording.'
						},
						official_documents_and_liturgical_history: {
							title: 'Official documents and liturgical history',
							note: 'Documents on Church teaching, the history of the prayers, and their use in the liturgy.'
						},
						scripture_language_and_scholarship: {
							title: 'Scripture, language, and scholarship',
							note: 'Bible editions, dictionaries, and other works cited in the notes.'
						}
					} satisfies Record<BibliographySectionId, { title: string; note: string }>,
					roles: {
						official_text: 'Latin textual witness',
						direct_approved_print: 'Latin textual witness',
						corroborating_latin_witness: 'corroborating Latin witness',
						derived_digital_collation_aid: 'supporting digital transcription',
						historical_wording_basis: 'basis for the translation',
						historical_wording_comparator: 'translation for comparison',
						official_liturgical_context: 'doctrinal or liturgical context',
						scripture_text: 'witness to the biblical text',
						rubric_control: 'liturgical rubrics',
						liturgical_history: 'liturgical history',
						quotation_control: 'quotation verification',
						lexical_support: 'dictionary support',
						grammatical_support: 'grammatical support',
						semantic_comparator: 'comparison of meaning',
						search_aid: 'search aid'
					} satisfies Record<BibliographyRole, string>,
					texts: (n: number) => (n === 1 ? '1 text' : `${n} texts`),
					lemmas: (n: number) => (n === 1 ? '1 dictionary entry' : `${n} dictionary entries`),
					uses: (n: number) => (n === 1 ? '1 citation' : `${n} citations`),
					textReference: 'text',
					word: 'word note',
					lemma: 'dictionary entry',
					verse: (n?: number) => (n ? `verse ${n}` : 'indicated verse'),
					verses: (first?: number, last?: number) =>
						first && last ? `verses ${first}–${last}` : 'indicated verses',
					loading: 'Loading citations…',
					failed: 'We couldn’t load the citations. Reload the page and open this entry again.',
					typeface: [
						'This edition is set in EB Garamond (Georg Duffner, Octavio Pardo), released under the ',
						'.'
					]
				}
	);
	const lead = $derived(lang === 'pl' ? bindProse(copy.lead) : copy.lead);
	const sectionNote = (section: BibliographySectionId) =>
		lang === 'pl' ? bindProse(copy.sections[section].note) : copy.sections[section].note;
	const sourceKey = (source: BibliographySource) => `${source.section}:${source.id}`;
	const sourceCount = (source: BibliographySource) =>
		[
			source.textCount ? copy.texts(source.textCount) : '',
			source.lemmaCount ? copy.lemmas(source.lemmaCount) : '',
			copy.uses(source.useCount)
		]
			.filter(Boolean)
			.join(' · ');
	const location = (use: BibliographyUse) =>
		use.kind === 'lemma'
			? copy.lemma
			: use.kind === 'text'
				? copy.textReference
				: use.kind === 'word'
					? copy.word
					: use.kind === 'range'
						? copy.verses(use.first, use.last)
						: copy.verse(use.first);
	const locator = (group: BibliographyDetailGroup) =>
		[group.section, group.printed, group.scan].filter(Boolean).join(' · ');

	// A native disclosure can already be open when the scripts arrive.
	// Check once on attachment and again on each subsequent toggle.
	function disclose(node: HTMLDetailsElement, source: BibliographySource) {
		if (node.open) void loadDetails(source);
	}

	async function loadDetails(source: BibliographySource) {
		const key = sourceKey(source);
		if (details[key] || loading[key]) return;
		loading[key] = true;
		failed[key] = false;
		try {
			details[key] = await loadBibliographySource(lang, source);
		} catch {
			failed[key] = true;
		} finally {
			loading[key] = false;
		}
	}
</script>

<svelte:head>
	<title>{msgs.bibliographyPageTitle} — Scrutabor</title>
	<meta name="description" content={msgs.bibliographyDescription} />
</svelte:head>

<div class="page">
	<PageNav {lang} current={msgs.bibliographyPageTitle} />

	<main>
		<h1 class="minor">{msgs.bibliographyPageTitle}</h1>
		<p class="what requires-script">{lead}</p>

		<div class="sections">
			{#each sections as section (section.id)}
				<section class="source-section" aria-labelledby={`section-${section.id}`}>
					<header>
						<h2 id={`section-${section.id}`}>{copy.sections[section.id].title}</h2>
						<p>{sectionNote(section.id)}</p>
					</header>

					<ul class="sources">
						{#each section.sources as source (source.id)}
							<li class="source">
								<details
									use:disclose={source}
									ontoggle={(event) => disclose(event.currentTarget, source)}
								>
									<summary>
										<span class="source-name">
											<cite lang="und">{source.title}</cite>
											{#if source.meta.length}
												<span class="edition-meta" lang="und">{source.meta.join(' · ')}</span>
											{/if}
										</span>
										<span class="source-count">{sourceCount(source)}</span>
									</summary>

									{#if loading[sourceKey(source)]}
										<span class="sr-only" role="status" aria-live="polite">{copy.loading}</span>
									{/if}
									<div class="source-body" aria-busy={loading[sourceKey(source)] ?? false}>
										{#if loading[sourceKey(source)]}
											<ContentLoader variant="source" />
										{:else if failed[sourceKey(source)]}
											<p class="state failure" role="alert">{copy.failed}</p>
										{:else if details[sourceKey(source)]}
											<ul class="evidence-groups">
												{#each details[sourceKey(source)] ?? [] as group (group.key)}
													{@const raw = locator(group)}
													{@const formatted = group.displayLocator ?? raw}
													<li class="evidence-group">
														<p class="role smallcaps">{copy.roles[group.role]}</p>
														{#if group.passages?.length}
															{#each group.passages as passage (passage.url)}
																<a
																	class="external locator passage"
																	href={passage.url}
																	target="_blank"
																	rel="external noopener"
																	{lang}>{passage.label}</a
																>
															{/each}
														{:else if group.url}
															<a
																class="external locator"
																href={group.url}
																target="_blank"
																rel="external noopener"
																lang={formatted === raw ? 'und' : lang}
																>{formatted}<svg
																	class="external-mark"
																	viewBox="0 0 12 12"
																	aria-hidden="true"><path d="M4 2h6v6M10 2 2 10"></path></svg
																></a
															>
														{:else}
															<p class="locator" lang={formatted === raw ? 'und' : lang}>
																{formatted}
															</p>
														{/if}
														<ul class="uses">
															{#each group.uses as use (use.key)}
																<li>
																	<a href={use.href}>{use.title}</a><span
																		>{' — '}{location(use)}</span
																	>
																</li>
															{/each}
														</ul>
														{#each group.notes ?? [] as note (note)}
															<p class="source-note">{lang === 'pl' ? bindProse(note) : note}</p>
														{/each}
													</li>
												{/each}
											</ul>
										{/if}
									</div>
								</details>
							</li>
						{/each}
					</ul>
				</section>
			{/each}
		</div>

		<p class="fine typeface">
			{copy.typeface[0]}<a
				class="external"
				href="https://scrutabor.org/OFL.txt"
				target="_blank"
				rel="external noopener license">SIL Open Font License</a
			>{copy.typeface[1]}
		</p>
	</main>
</div>

<style>
	.what {
		margin-top: 1.4rem;
		line-height: 1.65;
	}

	.sections {
		margin-top: 2.8rem;
	}

	.source-section + .source-section {
		margin-top: 3.2rem;
	}

	.source-section > header {
		max-width: var(--prose-width);
		margin-bottom: 1rem;
	}

	h2 {
		margin: 0;
		font-size: clamp(1.35rem, 2.4vw, 1.75rem);
		font-weight: 600;
		line-height: 1.2;
	}

	.source-section > header p {
		margin: 0.7rem 0 0;
		color: var(--ink-soft);
		font-size: 0.95rem;
		line-height: 1.45;
	}

	.sources,
	.evidence-groups,
	.uses {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.sources {
		border-top: 1px solid var(--border);
	}

	.source {
		border-bottom: 1px solid var(--border);
	}

	summary {
		display: grid;
		grid-template-columns: 0.8rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.35rem 0.8rem;
		padding: 1rem 0.3rem;
		cursor: pointer;
		list-style: none;
		border-radius: 0.35rem;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary::before {
		content: '›';
		color: var(--rubric);
		font-size: 1.15rem;
		line-height: 1;
		transform-origin: center;
		transition: transform 120ms ease;
	}

	details[open] summary::before {
		transform: rotate(90deg);
	}

	summary:hover {
		background: var(--wash);
	}

	.source-name {
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 0.15rem;
		overflow-wrap: anywhere;
	}

	summary cite {
		font-size: 1.06rem;
		font-style: normal;
		font-weight: 600;
		line-height: 1.28;
	}

	.edition-meta,
	.source-count {
		color: var(--ink-soft);
		font-size: 0.78rem;
		line-height: 1.3;
	}

	.source-count {
		text-align: right;
		white-space: nowrap;
	}

	.source-body {
		padding: 0.2rem 1rem 1.2rem 1.9rem;
	}

	.evidence-groups {
		margin-inline-start: 0.15rem;
		padding-inline-start: 1rem;
		border-inline-start: 1px solid var(--border);
	}

	.evidence-group {
		padding: 0.8rem 0;
	}

	.evidence-group + .evidence-group {
		border-top: 1px solid color-mix(in srgb, var(--border) 62%, transparent);
	}

	.role {
		margin: 0 0 0.18rem;
		color: var(--rubric);
		font-size: 0.7rem;
		letter-spacing: 0.055em;
	}

	.locator {
		display: inline;
		overflow-wrap: anywhere;
		margin: 0;
		color: var(--ink);
		font-size: 0.9rem;
		line-height: 1.45;
	}

	.locator.passage {
		display: block;
		width: fit-content;
		max-width: 100%;
	}

	.uses {
		margin-top: 0.42rem;
		color: var(--ink-soft);
		font-size: 0.88rem;
		line-height: 1.45;
	}

	.uses li + li {
		margin-top: 0.2rem;
	}

	.state {
		margin: 0;
		color: var(--ink-soft);
		font-style: italic;
	}

	.failure {
		color: var(--rubric);
	}

	a {
		color: inherit;
		text-decoration: none;
		border-bottom: 1px dotted var(--border);
	}

	a:hover {
		color: var(--rubric);
	}

	.external-mark {
		display: inline-block;
		width: 0.65em;
		height: 0.65em;
		margin-inline-start: 0.22em;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.35;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.typeface {
		margin-top: 2.8rem;
		color: var(--ink-soft);
		font-size: 0.9rem;
	}

	@media (max-width: 34rem) {
		.source-section + .source-section {
			margin-top: 2.6rem;
		}

		summary {
			grid-template-columns: 0.8rem minmax(0, 1fr);
			align-items: start;
		}

		.source-count {
			grid-column: 2;
			text-align: left;
			white-space: normal;
		}

		.source-body {
			padding-inline: 1.4rem 0.2rem;
		}
	}
</style>
