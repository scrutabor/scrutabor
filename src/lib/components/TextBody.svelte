<script lang="ts">
	import type { Snippet } from 'svelte';
	import TextFlow from '$lib/components/TextFlow.svelte';
	import { textFlowUnits, type FlowRow } from '$lib/text-flow';
	import { flowBinding } from '$lib/reading-flow';
	import type { Citation, GlossDocument, Speaker, TextDocument } from '$lib/corpus';
	import SourceNotes from '$lib/components/SourceNotes.svelte';
	import { M, type Lang } from '$lib/i18n';
	import { massForm } from '$lib/mass-form.svelte';
	import { collectTranslationRelationships } from '$lib/reading-text';
	import {
		isEveryonesResponse,
		isYours,
		mayJoin,
		role,
		sharedWithFaithful
	} from '$lib/role.svelte';
	import { initialFit } from '$lib/reading-geometry';
	import { syllabify } from '$lib/pronunciation';
	import { interlinearRuns, type InterlinearRun } from '$lib/interlinear';
	import { sourceFaceText, sourceWindow, type SourceFace } from '$lib/source-punctuation';
	import * as marks from '$lib/speaker-marks';

	// The rendered text itself, shared by the reading page and the ordo
	// flow. `ontap` makes the words buttons; the flow passes an idPrefix so
	// that the several texts on its page address their words apart.
	let {
		doc,
		gloss,
		lang,
		helpLevel,
		selectedId = null,
		idPrefix = '',
		ontap,
		onmark,
		verses,
		onverse,
		citedVerse = null,
		citedSegments = [],
		onsegmentselect,
		onlineselect,
		collapsedSegments = [],
		litanyColumns = false,
		showSpeakerNames = true,
		referenceOnly = false,
		hideOpeningRubric = false,
		openingRubricContext,
		showTranslationSources = true,
		verifiedTranslationCitations = [],
		layout,
		preceding,
		following,
		precededBySources = false,
		referenceEdges = {}
	}: {
		doc: TextDocument;
		gloss: GlossDocument;
		lang: Lang;
		helpLevel: number;
		selectedId?: string | null;
		/** Namespaces the DOM ids, for pages that show more than one text. */
		idPrefix?: string;
		ontap?: (id: string) => void;
		/** Asked for the key to the marks. Without it the mark is inert. */
		onmark?: (speaker: Speaker) => void;
		/** Verse numbers by segment id, for the texts that print them —
		 * the psalter. They take the speaker mark's column and its quiet
		 * ink; a segment with a speaker keeps its speaker mark instead. */
		verses?: Record<string, number>;
		/** Tapped a verse number. With it the numbers become buttons and
		 * the cited verse is marked; without it they are print. */
		onverse?: (no: number) => void;
		citedVerse?: number | null;
		/** Segments named by a search result or a reader-created share link. */
		citedSegments?: string[];
		/** Selects one segment, or extends the current range with Shift. */
		onsegmentselect?: (id: string, extend: boolean) => void;
		onlineselect?: (id: string) => void;
		/** Optional reading-page folds for repeated, already-familiar prayers. */
		collapsedSegments?: string[];
		/** Prayer-book setting: pair each litany invocation with its response. */
		litanyColumns?: boolean;
		/** Some devotional dialogues are already clear from V./R. alone. */
		showSpeakerNames?: boolean;
		/** Retained for study in this context, not a current part to say. */
		referenceOnly?: boolean;
		/** A standalone Mass prayer keeps the opening rubric's deep-link
		 * anchor, while leaving its continuous-rite direction to the Ordo. */
		hideOpeningRubric?: boolean;
		/** Qualify a general source rubric before its unaltered Latin and narrative. */
		openingRubricContext?: string;
		/** The landing specimen favours the always-open analysis box: its
		 * translation-sources disclosure pushed the box below the fold
		 * (owner, 2026-08-21), and the panel carries its own sources row. */
		showTranslationSources?: boolean;
		/** Audited prayer-level wording witnesses. An empty array deliberately
		 * suppresses the legacy inline inventory while it is being migrated. */
		verifiedTranslationCitations?: Citation[];
		/** Frame the semantic opening without requiring a long source row to stay whole. */
		layout?: Snippet<[Snippet, Snippet, boolean, boolean]>;
		/** The last row of the body rendered before this one in the same Ordo
		 * slot, and the first row of the body after it (see TextFlow). */
		preceding?: FlowRow;
		following?: FlowRow;
		/** The body before this one in the slot shows its translation sources
		 * on screen, so the first row's margin is neutralised there (TextFlow). */
		precededBySources?: boolean;
		/** Reading-reference blocks before or after this body's rows. */
		referenceEdges?: { before?: boolean; after?: boolean };
	} = $props();

	// A dot, not a colon: it is unreserved in a URL, so `?w=credo.w001`
	// stays readable instead of arriving as %3A, and it matches the corpus's
	// own dotted ids (ordinarium.credo).
	const domId = (id: string) => (idPrefix ? `${idPrefix}.${id}` : id);

	function tapWord(event: MouseEvent, wordId: string, segmentId: string) {
		event.stopPropagation();
		// Shift belongs to range selection. Giving it precedence here makes
		// every visible part of a line a possible endpoint without opening a
		// word panel or adding a redundant ?w= to the citation.
		if (event.shiftKey && onsegmentselect) onsegmentselect(segmentId, true);
		else {
			// Pointer activation need not focus a button in every browser. The
			// sheet must capture this control, not an earlier focused element.
			if (event.currentTarget instanceof HTMLElement) {
				event.currentTarget.focus({ preventScroll: true });
			}
			ontap?.(wordId);
		}
	}

	// V. and R. — versiculus and responsum — in red, the marks the 1962
	// typical edition prints down its dialogue pages and the marks a Polish
	// reader meets in the Pallottinum Ordo. They are also what this corpus's
	// own witnesses print by a wide margin: R. 96 times and V. 74 against
	// S. 36 and M. 15.
	//
	// (The books set them barred, ℣ and ℟. That pair lives in Letterlike
	// Symbols, a block EB Garamond does not carry, so they would drop to a
	// system face mid-line. Plain V. and R. it is, which is how plenty of
	// hand missals print them too.)
	//
	// EVERY spoken line carries its mark, including the ones the books
	// leave bare down the body of a prayer (owner, 2026-08-06). His reason
	// is the one that counts here: what confused him years ago, following
	// Mass in a printed missal, was exactly the lines that carry no mark. A
	// mark on every line answers "who says this" without the reader having
	// to work out where the last mark stopped applying — and it draws a
	// second line the page needs, between what is SAID and the narrative
	// around it.
	// The editorial rules — who is marked, whose voice is named, which verse
	// opens with the initial — are pure functions of the segments and live in
	// $lib/speaker-marks with their reasons and their tests. What is here is
	// only the binding of them to this document.
	const binding = $derived(
		flowBinding(
			doc,
			gloss,
			{ helpLevel, showSpeakerNames, hideOpeningRubric, litanyColumns, referenceOnly },
			massForm.value,
			role.value
		)
	);
	const segs = $derived(binding.segs);
	// A one-line fixed response has only one rubrical speaker, but its
	// participation still makes it an answer the reader needs identified.
	const answers = $derived(
		!referenceOnly && (marks.hasAnswers(segs) || marks.hasParticipation(segs))
	);
	// In a continuous shared prayer (Credo, Gloria, Sanctus, Agnus Dei,
	// and the ministers' Confiteor at low Mass) V./R. would pretend that a
	// dialogue exists. Name the shared participation in words instead.
	const firstSharedVerse = $derived(binding.firstSharedVerse);
	const sharedSpeaker = $derived(binding.sharedSpeaker);
	const sharedPrayer = $derived(binding.sharedPrayer);
	const namesSpeaker = (i: number) => binding.namesSpeaker(i);
	// Count spoken lines within this prayer. Biblical verse numbers keep their own addresses.
	const lineNumbers = $derived.by(() => {
		if (verses || litanyColumns || (!onsegmentselect && !onlineselect)) return [];
		let n = 0;
		const lines = segs.map((s) => (s.type === 'verse' ? ++n : 0));
		return n > 1 ? lines : [];
	});
	const marked = (i: number) => !referenceOnly && marks.marked(segs, i);
	const namesVoice = (i: number) => !referenceOnly && marks.namesVoice(segs, i);
	const firstVerse = $derived(marks.firstVerseWithInitial(segs));
	const segmentId = (id: string) => (idPrefix ? `${idPrefix}-${id}` : id);
	const rows = $derived(binding.rows);
	const flow = $derived(textFlowUnits(segs, rows, binding.options));
	const rowIndexOf = $derived.by(() => {
		const bySegment: number[] = [];
		rows.forEach((row, index) => {
			bySegment[row.primary] = index;
			if (row.response !== undefined) bySegment[row.response] = index;
		});
		return bySegment;
	});
	function rowSelected(rowIndex: number): boolean {
		const row = rows[rowIndex];
		if (!row) return false;
		const members = [row.primary, row.response].filter(
			(index): index is number => index !== undefined
		);
		return members.some(
			(index) => segs[index]?.type === 'verse' && citedSegments.includes(segs[index].id)
		);
	}
	// Bilingual (help 2) reads as a bilingual missal: plain Latin beside the
	// verse translation where the room allows, stacked where it does not.
	// The litany keeps its own two-column convention either way.
	const bilingual = $derived(helpLevel === 2 && !litanyColumns);
	const translationCitations = $derived(verifiedTranslationCitations);
	const translationRelationships = $derived(collectTranslationRelationships(segs, gloss));
	const revisionIncipits = $derived(
		translationRelationships.length
			? []
			: [
					...new Set(
						segs.flatMap((seg) =>
							seg.type === 'verse' &&
							seg.words?.length &&
							gloss.segments[seg.id]?.translation_relationship === 'revised'
								? [
										seg.words
											.slice(0, 5)
											.map((word) => word.form)
											.join(' ') + '…'
									]
								: []
						)
					)
				]
	);
	// A body that renders its translation sources after its rows stays linked
	// to the next body of its slot: on screen the block prices the seam with
	// its own margins and the last row's tail is neutralised (TextFlow); on
	// paper the block is not printed and the link prices the seam.
	const sourcesShown = $derived(
		helpLevel >= 2 && showTranslationSources && translationCitations.length > 0
	);
	let expandedSegments = $state<string[]>([]);
	// A deep link into a fold opens it: the cited verses and the selected
	// word's verse join the reader's own toggles. Without this a shared
	// ?s= painted a four-word incipit and a ?w= opened a panel over words
	// absent from the page.
	const selectedWordSegment = $derived(
		selectedId === null
			? undefined
			: segs.find((sg) => sg.words?.some((w) => domId(w.id) === selectedId))?.id
	);
	// The citation SEEDS the fold open; it does not pin it. A reader may
	// fold a cited repetition back down, and that choice is remembered
	// against the same citation re-opening it on the next effect run.
	let readerClosed = $state<string[]>([]);
	$effect(() => {
		const wanted = [...citedSegments, selectedWordSegment].filter(
			(id): id is string => id !== undefined && collapsedSegments.includes(id)
		);
		const missing = wanted.filter(
			(id) => !expandedSegments.includes(id) && !readerClosed.includes(id)
		);
		if (missing.length) expandedSegments = [...expandedSegments, ...missing];
	});
	const openSegments = $derived(new Set(expandedSegments));

	function toggleRepeated(id: string) {
		if (expandedSegments.includes(id)) {
			expandedSegments = expandedSegments.filter((segmentId) => segmentId !== id);
			readerClosed = [...readerClosed, id];
		} else {
			expandedSegments = [...expandedSegments, id];
			readerClosed = readerClosed.filter((segmentId) => segmentId !== id);
		}
	}

	// A familiar prayer's preview is an incipit, not a second editorial text.
	// Its Latin comes from the first four corpus words; the target-language
	// incipit comes from the first two clauses of that segment's translation.
	function translationIncipit(translation: string) {
		let end = -1;
		for (let i = 0; i < 2; i += 1) end = translation.indexOf(',', end + 1);
		return end < 0 ? translation : `${translation.slice(0, end)}…`;
	}
</script>

{#snippet latinLetters(form: string, raised: boolean)}{#if raised}{@const fit = initialFit(
			form.slice(0, 1),
			helpLevel === 1
		)}<span
			class="initial"
			style:font-size="{fit.scale}em"
			style:margin-inline-start="{fit.start}em"
			style:margin-inline-end="{fit.end}em">{form.slice(0, 1)}</span
		>{form.slice(1)}{:else}{form}{/if}{/snippet}

{#snippet baseFace(form: string, suffix = '', raised = false, prefix = '')}{@const fit = initialFit(
		form.slice(0, 1),
		helpLevel === 1
	)}{@const ending = suffix && helpLevel === 1 ? (syllabify(form).at(-1) ?? '') : ''}{@const stem =
		form.slice(0, form.length - ending.length)}<span
		class="base"
		style:padding-top={raised && helpLevel !== 1 ? `${fit.padTop}em` : null}
		style:padding-bottom={raised && helpLevel !== 1 ? `${fit.padBottom}em` : null}
		>{prefix}{#if ending}{#if stem}{@render latinLetters(stem, raised)}{/if}<span
				class="word-ending">{@render latinLetters(ending, raised && !stem)}{suffix}</span
			>{:else}{@render latinLetters(form, raised)}{suffix}{/if}</span
	>{/snippet}

{#snippet face(source: SourceFace, raised = false, target?: string)}<ruby
		>{@render baseFace(
			source.word.form,
			source.suffix,
			raised,
			source.prefix
		)}{#if helpLevel === 1 && target}<rt {lang}><span class="caption-content">{target}</span></rt
			>{/if}</ruby
	>{/snippet}

{#snippet constructionRuby(
	run: InterlinearRun,
	target: string,
	sharedRaised: boolean,
	interactive: boolean,
	faces: Map<string, SourceFace>
)}<ruby class="shared-gloss">
		<span class="shared-base">
			{#each run.words as word, index (word.id)}
				{@const raised = sharedRaised && index === 0}
				{@const source = faces.get(word.id)!}
				<span
					class="token"
					id={interactive && domId(word.id) !== target ? domId(word.id) : undefined}
				>
					<span class:word={!interactive}
						>{@render baseFace(word.form, source.suffix, raised, source.prefix)}</span
					>
				</span>{#if index < run.words.length - 1}{' '}{/if}
			{/each}
		</span>
		<rt {lang}><span class="caption-content">{run.alignment?.gloss}</span></rt>
	</ruby>{/snippet}

{#snippet segment(seg: TextDocument['segments'][number], i: number)}
	{#if collapsedSegments.includes(seg.id)}
		{@render verse(seg, i, true, openSegments.has(seg.id))}
	{:else if seg.type === 'rubric' && hideOpeningRubric && i === 0}
		<!-- Bibliography backlinks cite this exact segment. The direction is
		     hidden here, not deleted: its anchor still resolves at the prayer's
		     opening and the Ordo renders the complete segment. -->
		<span
			class="rubric-anchor"
			class:segment-selected={citedSegments.includes(seg.id)}
			id={segmentId(seg.id)}
			aria-hidden="true"
		></span>
	{:else if seg.type === 'rubric'}
		<div
			class="rubric"
			class:segment-selected={citedSegments.includes(seg.id)}
			id={segmentId(seg.id)}
		>
			{#if i === 0 && openingRubricContext}
				<p class="rubric-narrative rubric-context">{openingRubricContext}</p>
			{/if}
			<p class="rubric-la" lang="la">{seg.text}</p>
			<!-- Narratives ride in EVERY mode (owner, 2026-08-21): what
			     happens at the altar is the prayer book's own layer, not
			     translation help — łacina without it read as lacking, while
			     labels like "z formularza dnia" stayed, so the mode was
			     never "pure Latin" to begin with. The mode governs language
			     help on the prayers alone. -->
			{#if gloss.segments[seg.id]?.narrative}
				<p class="rubric-narrative">{gloss.segments[seg.id].narrative}</p>
				<SourceNotes citations={gloss.segments[seg.id].narrative_citations} {lang} />
			{/if}
		</div>
	{:else}
		{@render verse(seg, i)}
	{/if}
{/snippet}

{#snippet flowRow(item: FlowRow)}
	{@const row = item.row}
	{@const primary = segs[row.primary]}
	{#if row.response !== undefined}
		<div class="litany-pair">
			<div class="litany-cell litany-invocation">
				{@render segment(primary, row.primary)}
			</div>
			<div class="litany-cell litany-response">
				{@render segment(segs[row.response], row.response)}
			</div>
		</div>
	{:else}
		{@render segment(primary, row.primary)}
	{/if}
{/snippet}

{#snippet translationLabel()}
	{#if helpLevel === 2 && gloss.translation_label && segs.some((seg) => seg.type === 'verse' && gloss.segments[seg.id]?.translation)}
		<p class="translation-label" {lang}>{gloss.translation_label}</p>
	{/if}
{/snippet}

{#snippet opening()}
	{@render translationLabel()}
	<!-- A body that fits its opening ends there: its last row then meets the
	     next body across the partition, so the opening too knows what follows. -->
	<TextFlow
		units={flow.opening}
		row={flowRow}
		{helpLevel}
		{litanyColumns}
		responseRow={flow.responseRow}
		{preceding}
		{following}
		sourcesAfter={sourcesShown}
		sourcesBefore={precededBySources}
		{referenceEdges}
	/>
{/snippet}

{#snippet continuation()}
	<TextFlow
		units={flow.continuation}
		row={flowRow}
		{helpLevel}
		{litanyColumns}
		responseRow={flow.responseRow}
		preceding={flow.opening.at(-1)?.rows.at(-1)}
		{following}
		sourcesAfter={sourcesShown}
		referenceEdges={{ after: referenceEdges.after }}
	/>
	{@render translationSources()}
{/snippet}

{#snippet translationSources()}
	{#if helpLevel >= 2 && showTranslationSources && translationCitations.length}
		<div class="translation-sources">
			<SourceNotes
				citations={translationCitations}
				relationships={translationRelationships}
				{revisionIncipits}
				{lang}
				centered
			/>
		</div>
	{/if}
{/snippet}

{#if layout}
	{@render layout(
		opening,
		continuation,
		flow.continuation.length > 0 || sourcesShown,
		flow.compactOpening
	)}
{:else}
	{@render translationLabel()}
	<TextFlow
		units={[...flow.opening, ...flow.continuation]}
		row={flowRow}
		{helpLevel}
		{litanyColumns}
		responseRow={flow.responseRow}
		{preceding}
		{following}
		sourcesAfter={sourcesShown}
		sourcesBefore={precededBySources}
		{referenceEdges}
	/>
	{@render translationSources()}
{/if}

{#snippet verse(
	seg: TextDocument['segments'][number],
	i: number,
	repeated = false,
	repeatedOpen = false
)}
	{#if seg.type === 'verse'}
		{@const speaker = seg.speaker}
		<!-- Who says it, and how loudly. Absent attribution renders as
		     nothing at all: the corpus says "not read yet" by leaving the
		     field out, and a missal that guessed would be worse than one
		     that is silent. The reader's own lines carry the strongest
		     mark, because finding them at a glance is the whole point. -->
		{@const mine = answers && isYours(seg, role.value, massForm.value)}
		{@const showVoice = namesVoice(i)}
		<!-- WHO SAYS THE LINE is an objective fact. The role setting may
		     emphasize the reader's own part, but it cannot rename the people
		     who deliver it. The Missal's speaker and the faithful's sourced
		     participation are therefore combined independently of the chosen
		     viewpoint. Conditional participation stays in the separate
		     “may join” note below. -->
		{@const faithfulShare = sharedWithFaithful(seg, massForm.value)}
		{@const everyones = !referenceOnly && isEveryonesResponse(seg, massForm.value)}
		{@const joinable =
			!referenceOnly &&
			mayJoin(seg, massForm.value) &&
			marks.namesConditionalParticipation(segs, i, massForm.value)}
		{@const performance = binding.namesPerformance(i)}
		{@const hasPerformance = !!seg.participation?.[massForm.value]?.performance && !referenceOnly}
		{@const quietPriestWithFaithful =
			joinable &&
			!hasPerformance &&
			showVoice &&
			seg.speaker === 'sacerdos' &&
			seg.voice === 'secreto'}
		{@const choirWithFaithful =
			joinable && !hasPerformance && showVoice && speaker === 'schola' && seg.voice === 'cantus'}
		{@const nameSpeaker =
			!hasPerformance && (sharedPrayer ? i === firstSharedVerse : namesSpeaker(i))}
		{@const speakerName =
			sharedPrayer && !sharedSpeaker
				? M[lang].faithful
				: faithfulShare && seg.speaker
					? M[lang].faithfulWith[seg.speaker]
					: faithfulShare
						? M[lang].faithful
						: seg.speaker
							? M[lang].speakers[seg.speaker]
							: undefined}
		{#if performance || (showSpeakerNames && nameSpeaker) || (!hasPerformance && showVoice) || joinable}
			<p class="who" class:yours={mine}>
				{#if performance}<span class="who-performance">{M[lang].participationPerformance}</span
					>{/if}
				{#if showSpeakerNames && nameSpeaker && speakerName}<span class="who-name"
						>{speakerName}</span
					>{/if}
				<!-- The first degree: the short responses the instruction asks
				     that every congregation be able to make (nn. 25 a, 31 a).
				     A newcomer's question is not which lines they MAY say but
				     which ones everybody is about to, and this is the answer
				     to that one. -->
				{#if everyones}<span class="who-all">{M[lang].everyone}</span>{/if}
				{#if quietPriestWithFaithful}
					<span class="who-voice">{M[lang].quietPriest}</span>
				{:else if choirWithFaithful}
					<span class="who-voice"
						>{showSpeakerNames && nameSpeaker ? M[lang].sings : M[lang].choirSings}</span
					>
				{:else if !hasPerformance && showVoice && seg.voice && seg.voice !== 'clara'}<span
						class="who-voice">{M[lang].voices[seg.voice]}</span
					>{/if}
				{#if joinable}<span class="who-join">{M[lang].mayJoin}</span>{/if}
			</p>
		{/if}
		{@const showMark = !sharedPrayer && marked(i)}
		{@const verseNo = seg.speaker ? undefined : verses?.[seg.id]}
		{@const window = sourceWindow(
			seg,
			0,
			repeated && !repeatedOpen ? 4 : seg.words?.length,
			(gloss.segments[seg.id]?.alignments ?? []).map((alignment) => alignment.words)
		)}
		{@const faces = new Map(window.faces.map((face) => [face.word.id, face]))}
		{@const visibleWords = window.faces.map((face) => face.word)}
		{@const interlinear = interlinearRuns(visibleWords, gloss.segments[seg.id])}
		{@const selected = citedSegments.includes(seg.id)}
		<!-- Contiguity is decided by RENDER adjacency, not array order: in
		     the litany's two-column rows an invocation and its response sit
		     side by side, so each one's vertical neighbour is the previous
		     or next ROW, not the other half of its own pair. -->
		{@const rowIndex = rowIndexOf[i] ?? i}
		{@const joinsSelectedBefore = selected && rowSelected(rowIndex - 1)}
		{@const joinsSelectedAfter = selected && rowSelected(rowIndex + 1)}
		<!-- In the bilingual columns the reservation is skipped: the grid's
		     row-gap already clears the initial's rise, and an inline margin
		     here would defeat the baseline alignment that keeps a verse and
		     its translation on one line (it did — the first row sat 10px
		     off until this condition). -->
		{@const fit0 =
			i === firstVerse ? initialFit(seg.words?.[0]?.form.slice(0, 1) ?? '', helpLevel === 1) : null}
		<p
			class="verse"
			style:margin-top={fit0 && !bilingual ? `${fit0.reserve}em` : null}
			style:--print-initial-reserve={fit0 ? `calc(var(--reading) * ${fit0.reserve})` : null}
			style:--selection-initial-start={fit0 ? `calc(var(--reading) * ${-fit0.reserve})` : null}
			class:glossed={helpLevel === 1}
			class:quiet={!referenceOnly && seg.voice === 'secreto' && !hasPerformance}
			class:answer={mine}
			class:marked={showMark || verseNo !== undefined || repeated}
			class:repeated
			class:repeated-open={repeatedOpen}
			class:cited={verseNo !== undefined && verseNo === citedVerse}
			class:segment-selectable={!!onsegmentselect || !!onlineselect}
			class:segment-selected={selected}
			class:segment-joins-before={joinsSelectedBefore}
			class:segment-joins-after={joinsSelectedAfter}
			id={verseNo !== undefined ? segmentId(`v${verseNo}`) : segmentId(seg.id)}
			lang="la"
		>
			{#if onsegmentselect}<button
					type="button"
					class="segment-control"
					data-line={lineNumbers[i]}
					{lang}
					aria-pressed={selected}
					aria-label={selected
						? citedSegments.length === 1
							? M[lang].segmentDeselect
							: M[lang].segmentNarrow
						: M[lang].segmentSelect}
					onclick={(event) => onsegmentselect?.(seg.id, event.shiftKey)}
				></button>{/if}
			{#if onlineselect && lineNumbers[i]}<button
					type="button"
					class="line-number requires-script"
					{lang}
					aria-pressed={selected}
					aria-label={(selected ? M[lang].reader.unline : M[lang].reader.line) +
						' ' +
						lineNumbers[i]}
					data-line={lineNumbers[i]}
					onclick={() => onlineselect?.(seg.id)}
				></button>{/if}
			{#if verseNo !== undefined}<span
					class="segment-anchor"
					id={segmentId(seg.id)}
					aria-hidden="true"
				></span>{/if}
			<!-- The mark the books print in red beside the line, and then the
			     words with NO text node between: a space there would push the
			     first line one space past the lines it wraps onto, and the
			     hanging indent exists precisely to line them up. The mark is
			     not a word of the text — it carries the speaker's name for
			     anyone who cannot see the colour, and the tap targets stay
			     the words. Word and trailing punctuation form one atomic
			     token (inline-block): the line breaker may only break at the
			     spaces BETWEEN tokens, never between a word and its comma or
			     period. Guarded by the one-rect e2e invariant. -->
			<!-- The button OPENS THE LEGEND, so its accessible name says so —
			     a name that only described the mark promised nothing and
			     delivered a dialog. The line's speaker is announced by the
			     sr-only span beside it, with the SAME name the sighted
			     reader sees: naming the rubrical speaker there while the
			     visible label says "the faithful" contradicted the role
			     setting exactly where it does its work. -->
			{#if repeated}<button
					type="button"
					class="mark repeated-toggle"
					{lang}
					aria-expanded={repeatedOpen}
					aria-label={repeatedOpen ? M[lang].repeatedPrayerHide : M[lang].repeatedPrayerShow}
					onclick={() => toggleRepeated(seg.id)}
					><span class="ink" aria-hidden="true">›</span></button
				>
			{:else if showMark && speaker}{#if onmark}<button
						type="button"
						class="mark"
						class:yours={mine}
						{lang}
						aria-label={`${M[lang].markTitle[speaker]}. ${M[lang].markLegendAction}`}
						onclick={() => onmark?.(speaker)}
						><span class="ink">{marks.MARKS[speaker]}</span></button
					>{:else}<span class="mark" class:yours={mine} aria-hidden="true"
						>{marks.MARKS[speaker]}</span
					>{/if}<span class="sr-only" {lang}>{speakerName ?? M[lang].speakers[speaker]}:</span
				>{:else if verseNo !== undefined}{#if onverse}<button
						type="button"
						class="mark verse-number"
						{lang}
						aria-label={M[lang].verseAria(verseNo)}
						aria-pressed={verseNo === citedVerse}
						onclick={() => onverse?.(verseNo)}><span class="ink">{verseNo}</span></button
					>{:else}<span class="mark verse-number">{verseNo}</span
					>{/if}{/if}{#each interlinear as run (run.words[0].id)}{#if helpLevel === 1 && run.alignment?.gloss && run.words.length > 1}{@const sharedRaised =
						i === firstVerse &&
						visibleWords.indexOf(run.words[0]) === 0}{@const constructionTarget = domId(
						run.alignment.anchor ?? run.words[0].id
					)}{@const constructionSelected = run.words.some(
						(word) => selectedId === domId(word.id)
					)}<span class="token-group">
						{#if ontap}
							<button
								type="button"
								class="word word-construction"
								id={constructionTarget}
								class:selected={constructionSelected}
								aria-label={`${run.words.map((word) => sourceFaceText(faces.get(word.id)!)).join(' ')} — ${run.alignment.gloss}`}
								onclick={(event) =>
									tapWord(
										event,
										constructionSelected && selectedId ? selectedId : constructionTarget,
										seg.id
									)}
							>
								{@render constructionRuby(run, constructionTarget, sharedRaised, true, faces)}
							</button>
						{:else}
							{@render constructionRuby(run, constructionTarget, sharedRaised, false, faces)}
						{/if}
					</span>{' '}{:else}{#each run.words as w (w.id)}{@const wi =
							visibleWords.indexOf(w)}{@const raised = i === firstVerse && wi === 0}{@const source =
							faces.get(w.id)!}{@const target =
							run.alignment?.gloss ?? gloss.words[w.id]?.gloss}<span
							class="token"
							class:word-selected={selectedId === domId(w.id)}
							>{#if ontap}<button
									class="word"
									id={domId(w.id)}
									class:selected={selectedId === domId(w.id)}
									aria-label={helpLevel === 1 && target
										? `${sourceFaceText(source)} — ${target}`
										: undefined}
									onclick={(event) => tapWord(event, domId(w.id), seg.id)}
									>{@render face(source, raised, target)}</button
								>{:else}<span class="word">{@render face(source, raised, target)}</span>{/if}</span
						>{' '}{/each}{/if}{/each}{#if window.after}…{/if}
		</p>
		{@const translation = gloss.segments[seg.id]?.translation}
		{#if helpLevel >= 2 && translation}
			<div class="seg-extra">
				<p class="translation">
					{repeated && !repeatedOpen ? translationIncipit(translation) : translation}
				</p>
			</div>
		{/if}
	{/if}
{/snippet}

<style>
	.line-number {
		display: none;
	}
	.rubric-anchor {
		display: block;
		height: 0;
	}

	.segment-anchor {
		position: absolute;
	}

	.rubric.segment-selected {
		border-radius: 0.24rem;
		background: color-mix(in srgb, var(--wash) 78%, var(--bg));
	}

	/* Segment selection is a painted layer only. It never changes the verse's
	   width, padding, line breaks or margins, so following lines cannot jump
	   when a shared link is opened. The tint reaches down to an interlinear
	   gloss through paint outside the box rather than reserving new space. */
	.verse:has(.initial) {
		--selection-block-start: var(--selection-initial-start);
	}

	.verse.segment-selectable {
		position: relative;
		isolation: isolate;
	}

	/* The paint layer exists before and after selection. Selection changes its
	   colour only: no child, pseudo-element or box-model value enters or leaves
	   the rendered tree when the reader chooses a line. */
	.verse.segment-selectable::before {
		position: absolute;
		inset: var(--selection-block-start) 0 var(--selection-block-end) calc(var(--reading) * -0.44);
		border-radius: 0.24rem;
		background: transparent;
		content: '';
		pointer-events: none;
		z-index: -2;
	}

	.verse.segment-selected + .seg-extra {
		/* Opaque blend, although visually as quiet as the former translucent
		   wash. Adjacent selected lines overlap by a fraction of a pixel to
		   cover font-metric rounding; an alpha colour made that overlap a
		   darker horizontal seam. Equal opaque paint remains exactly equal. */
		background: color-mix(in srgb, var(--wash) 78%, var(--bg));
		border-radius: 0.24rem;
	}

	.verse.segment-selected::before {
		/* A citation keeps the one useful part of the former handle: a quiet
		   full-height rule attached to the wash. Nothing is painted before the
		   reader selects the line. */
		background:
			linear-gradient(var(--rubric), var(--rubric)) left / 0.12rem 100% no-repeat,
			color-mix(in srgb, var(--wash) 78%, var(--bg));
	}

	/* A contiguous citation is one object. Internal corners would cut the
	   red guide into separate pills even though the wash already joins; only
	   the two outside ends of the selected range remain rounded. */
	.verse.segment-selected.segment-joins-before::before {
		border-start-start-radius: 0;
		border-start-end-radius: 0;
	}

	.verse.segment-selected.segment-joins-after::before {
		border-end-start-radius: 0;
		border-end-end-radius: 0;
	}

	/* One real button owns the non-interactive area of the line. It is a
	   sibling beneath the word and speaker buttons, never their ancestor: the
	   HTML stays valid, assistive technology gets a labelled control, and a
	   word tap or text selection remains its own action. */
	.segment-control {
		position: absolute;
		inset: var(--selection-block-start) 0 var(--selection-block-end) calc(var(--reading) * -0.44);
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		touch-action: manipulation;
		z-index: 0;
	}

	.segment-control:focus-visible {
		outline: none;
	}

	.verse:has(> .segment-control:focus-visible)::before {
		background: color-mix(in srgb, var(--wash) 78%, var(--bg));
		box-shadow: inset 0.24rem 0 var(--rubric);
	}

	.translation-label {
		margin: 0 0 calc(var(--reading) * 0.55);
		color: var(--ink-soft);
		font-size: calc(var(--reading-bare) * 0.9);
		line-height: 1.5;
		text-align: center;
		break-after: avoid;
	}

	.translation-sources {
		margin: calc(var(--reading) * 1.1) 0 calc(var(--reading) * 0.55);
	}

	.litany-pair {
		display: grid;
		grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
		column-gap: calc(var(--reading) * 0.55);
		align-items: start;
	}

	.litany-cell {
		min-width: 0;
	}

	@media (max-width: 30rem) {
		.litany-pair {
			grid-template-columns: minmax(0, 0.82fr) minmax(0, 1fr);
			column-gap: calc(var(--reading) * 0.4);
		}
	}

	/* The attribution line: small caps, quiet, above the words it names —
	   the shape a missal uses for its S. and M. */
	.who {
		/* Keep a label closer to the verse it introduces. A preceding rubric's
		   larger margin collapses with this one instead of adding another gap. */
		margin: calc(var(--reading) * (0.517 + var(--gloss-gap))) 0 calc(var(--reading) * 0.103);
		font-size: calc(var(--reading) * 0.497);
		letter-spacing: 0.09em;
		text-transform: lowercase;
		font-variant-caps: small-caps;
		color: var(--ink-soft);
		display: flex;
		gap: calc(var(--reading) * 0.414);
		align-items: baseline;
	}

	.who-performance {
		font-variant-caps: normal;
		letter-spacing: normal;
		text-transform: none;
	}

	.who:has(+ .verse.glossed) {
		margin-bottom: calc(var(--reading) * -0.26);
	}

	/* A raised initial reaches above the ordinary verse's line box. The
	   compact label-to-verse correction above therefore puts its ink into
	   the label's cap-height zone even though the boxes still appear spaced.
	   Give that exceptional first line visible clearance. A little air above
	   the label preserves the stronger gap on that side, so it still plainly
	   names the prayer below rather than the preceding passage. */
	.who:has(+ .verse .initial) {
		padding-top: calc(var(--reading) * 0.16);
	}

	.who:has(+ .verse:not(.glossed) .initial) {
		margin-bottom: calc(var(--reading) * 0.75);
	}

	.who:has(+ .verse.glossed .initial) {
		margin-bottom: calc(var(--reading) * 0.39);
	}

	@media screen {
		.who:has(+ .verse.glossed),
		.who:has(
			:global(.who-voice),
			:global(.who-join),
			:global(.who-all),
			:global(.who-performance)
		) {
			padding-block-end: calc(var(--reading) * 0.25);
		}
	}

	/* Set like the voice mark it sits beside — the same size and tracking,
	   in the rubric's red, because it says something about the reader's own
	   part rather than about the celebrant's. */
	.who-all {
		color: var(--rubric);
	}

	/* The speaker's mark, in the red the books use for everything that is
	   not the text itself. Fixed width, so the marks read as a column of
	   their own and the Latin beside them keeps one straight edge — the
	   way S. and M. sit in a hand missal. Works at every width: the mark
	   is part of the line, not something hung in a margin a phone does
	   not have. */
	.mark {
		/* `font` before `font-size`, or the shorthand resets it: a button
		   carries the browser's own font otherwise, and the mark has to be
		   the page's face at the page's size. */
		font: inherit;
		display: inline-block;
		width: calc(var(--reading) * 1.379);
		/* The OTHER voice's mark is quiet ink. Red is kept for the reader's
		   own lines, so that the answer to "which of these do I say?" is
		   the colour of the page rather than something to work out — the
		   way a bilingual missal sets the people's parts in bold. This is
		   what makes the choice of part change the page rather than only
		   its labels. */
		color: var(--ink-soft);
		font-size: calc(var(--reading) * 0.655);
		user-select: none;
		/* A button, and it looks exactly like the letter a missal prints:
		   no chrome, no underline. Tapping it opens the key — the owner
		   found a help cursor with a slow native tooltip invited a click
		   and then did nothing, which is worse than either alone. */
		appearance: none;
		border: 0;
		background: none;
		padding: 0;
		text-align: start;
	}

	/* Only a mark that DOES something invites the hand: a tappable
	   speaker mark opens the key, a verse number cites its verse. A
	   plain span in the margin is print, and print offered a dead
	   pointer (the owner found it). */
	button.mark {
		cursor: pointer;
	}

	button.mark:hover {
		text-decoration: underline dotted;
		text-underline-offset: 0.25em;
	}

	/* A repeated familiar prayer is still an ordinary verse. Its disclosure
	   occupies the same fixed gutter as V./R., so folding changes only how many
	   corpus words are shown — never the line's type, indentation or columns. */
	.repeated-toggle {
		color: var(--rubric);
	}

	.repeated-toggle .ink {
		display: inline-block;
		transition: transform 120ms ease;
	}

	.verse.repeated-open .repeated-toggle .ink {
		transform: rotate(90deg);
	}

	/* The ring goes round the LETTER, not the gutter. A mark's box is a
	   fixed 1.379 of the reading size — the width the Latin column is
	   indented by, which is what keeps every verse on one left edge — and
	   `V.` fills less than half of it. A ring on that box drew a rectangle
	   three times the width of the letter and reached over the first word
	   of the line (owner, 2026-08-09). The span holds the ink and nothing
	   else; the button keeps the width the column needs. */
	button.mark:focus-visible {
		outline: none;
	}

	button.mark:focus-visible .ink {
		outline: 2px solid var(--rubric);
		outline-offset: 2px;
		border-radius: 0.1em;
	}

	/* The cited verse: its number in rubric red — the same signal the
	   reader's own lines use, here meaning "the verse this link names". */
	.verse.cited > .mark {
		color: var(--rubric);
	}

	.mark.yours {
		color: var(--rubric);
		font-weight: 600;
	}

	/* The opening initial, red, standing on the same baseline as the word it
	   begins — large enough to open the prayer, not so large that it opens a
	   hole in the line above. */
	.initial {
		color: var(--rubric);
		line-height: 0;
		text-indent: 0;
	}

	/* The reader's own lines are marked by their MARK — heavier, and in
	   the red the eye is already looking for. They used to carry a red rule
	   down the edge as well, which was a second device saying the same
	   thing in the same colour as the rule beside a rubric: two vertical
	   red lines on one page, meaning different things. The rule now means
	   one thing, "this is a rubric", and the mark carries the rest. */

	/* Said silently: still fully legible — it is the text of the Mass, not
	   an aside — but set apart so that what is heard reads first. */
	.verse.quiet {
		color: var(--ink-soft);
	}

	/* Hanging indent: the mark sits out at the edge and every line of the
	   verse — the first and the ones it wraps onto — aligns past it, so
	   the marks form their own column and the Latin keeps one straight
	   left edge. Verses with no mark indent the same, or an unattributed
	   line would jut out among attributed ones. */
	/* THE INITIAL RESERVES ITS OWN SPACE, and the verse carrying it is the
	   only place that can. Vertical padding on an INLINE box paints and
	   reserves nothing — it does not grow the line — so the raised letter
	   rises out of the top of its line and into whatever stands above it.
	   Every speaker label on a movement sat 20px clear of its verse except
	   the four before a drop cap, which had 13 (owner, 2026-08-10).
	   The margin is set from `initialFit().reserve` — the wash's own
	   measured padTop plus the half-leading the bare modes' tighter
	   leading takes back — so the space reserved and the space painted
	   cannot drift apart. Compensating in the label instead would
	   have meant compensating in the rubric and the translation too, and
	   in whatever comes next: the fault is the verse's, so the verse pays.
	   The mirror of --gloss-gap, which is ink hanging BELOW its box. */
	.verse {
		--word-selection-inline: -0.05em;
		--selection-block-start: calc(var(--reading) * 0.14);
		--selection-block-end: calc(var(--reading) * -0.08);
		font-size: var(--reading-bare);
		/* 1.5, down from 1.75 (owner, 2026-08-21): the bare modes read as
		   a prayer book, and printed missals set their verses close to
		   solid — 1.75 was the interlinear's air bleeding into modes that
		   have no glosses to make room for. Interlinear pairs reserve their
		   own annotation rows below. At 1.5 a
		   wrapped verse holds together as one unit and the verse margin
		   finally reads as structure, not as one more line gap. */
		line-height: 1.5;
		/* the bare modes' own rhythm — priced on the bare scale the text
		   reads at (the study margin sat here first, and under 19.5px
		   text it read as a blank line between every verse) */
		margin: 0 0 calc(var(--reading-bare) * 0.62);
		padding-inline-start: calc(var(--reading) * 1.379);
		/* no last word alone on its line (Glorificámus / te.) — a
		   progressive nicety where the engine has it */
		text-wrap: pretty;
	}

	/* Only a line that carries a mark hangs out to the left for it. A line
	   continuing the same voice keeps the column, which is what says it is
	   still that voice. */
	.verse.marked {
		text-indent: calc(var(--reading) * -1.379);
	}

	/* Measured, because the proportions were backwards: a gloss sat ON the
	   Latin it belongs to (0.1px, sometimes touching a descender) with 27px
	   of nothing beneath it, so every pair read as two loose lines rather
	   than one word and its meaning.

	   Proximity is the only thing making that pairing legible, so a gloss
	   sits close to the Latin it glosses and every line stands well clear
	   of the next.

	   ONE rhythm down the page, and one left edge. The page used to open
	   up between verses, and the owner's report was that it looked
	   arbitrary — which it was: whether a verse takes one line or two is
	   a fact about the WINDOW, not about the text, so the tight gap
	   marked something a reader cannot learn and that moves when the
	   phone is turned. A hanging indent for the continuations was tried
	   in its place and was worse: it broke the column AND, by setting its
	   own text-indent, it undid the one the speaker mark hangs on, so a
	   marked verse's words stood 2rem right of an unmarked one's. The
	   column is flush; what says a verse has begun is its capital, its
	   stop, and the mark when the voice changes. */
	.verse.glossed {
		/* Ordinary inline flow retains a full word space between pairs. */
		--word-selection-inline: -0.11em;
		--word-selection-block-end: calc(var(--reading) * -0.08);
		/* The pair's trailing margin belongs to reading rhythm, not its wash. */
		--selection-block-end: calc(var(--reading) * 0.5 + var(--word-selection-block-end));
		container-type: inline-size;
		font-size: var(--reading);
		line-height: 1.3;
		/* Each pair owns its annotation and external reading-line spacing,
		   including at a verse boundary. No hydration-time fitting is needed. */
		margin-bottom: 0;
	}

	.verse.glossed.segment-joins-after {
		/* Slightly overlap the next wash to absorb subpixel rounding. */
		--selection-block-end: calc(var(--reading) * -0.141);
	}

	.verse.glossed > .token,
	.verse.glossed > .token-group {
		/* Align Latin, not the pair's last annotation baseline. The verse's
		   matching source leading also keeps its speaker mark on that row. */
		vertical-align: top;
		margin-bottom: calc(var(--reading) * 0.5);
	}

	/* text-indent INHERITS, and an inline-block establishes its own first
	   line box — so the verse's hanging indent would be re-applied inside
	   every token and every word would sit 2rem left of where it belongs,
	   printing them on top of one another. The indent belongs to the verse
	   alone; everything inside it starts at zero. */
	.token,
	.token-group,
	.mark {
		position: relative;
		text-indent: 0;
		z-index: 1;
	}

	.token {
		/* A raised opening initial enlarges the selection surface of the whole
		   verse, but that reservation belongs only to the token which actually
		   contains the initial. Letting the verse-level value inherit into every
		   later token made a selected word on a wrapped line paint over the gloss
		   above it. Ordinary words therefore keep the normal line inset; the
		   initial's own token opts into the measured reservation below. */
		--word-selection-block-start: calc(var(--reading) * 0.14);
		display: inline-block;
		isolation: isolate;
	}

	.token-group {
		--word-selection-block-start: calc(var(--reading) * 0.14);
		display: inline-block;
		isolation: isolate;
	}

	.token:has(.initial),
	.token-group:has(.initial) {
		--word-selection-block-start: var(--selection-initial-start);
	}

	.shared-base {
		white-space: nowrap;
	}

	.word {
		font: inherit;
		background: none;
		border: none;
		padding: 0;
		margin: 0;
		color: inherit;
	}

	/* The permanent token is the selection surface for its Latin word and
	   interlinear gloss. It is as wide as the wider half of that ruby pair,
	   while its block edges are the physical reading line's edges. The same
	   block inset variables paint the selected segment and selected word:
	   one can therefore never protrude beyond the other, and selection still
	   changes paint only — never padding, line-height or rendered children. */
	.base {
		padding: 0.06em 0.069em calc(var(--reading) * var(--gloss-gap));
		/* The wash wants a little air around the letters; the LETTERS must
		   not move for it. Horizontal padding on an inline box is layout,
		   not just paint, so that 0.1rem was pushing every Latin word
		   1.6px into its ruby column while the gloss started at the column
		   edge — which is why the glosses read as sitting further left
		   than the Latin. Cancelled here: the wash keeps its air, the text
		   keeps the margin. */
		margin-inline: -0.069em;
		border-radius: 0.172em;
	}

	/* Keep closing source punctuation with the final syllable during emergency
	   wrapping, without adding characters to copied Latin. */
	.word-ending {
		white-space: nowrap;
	}

	button.word {
		cursor: pointer;
	}

	.word-construction {
		display: inline;
	}

	/* Keep ruby semantics, using ordinary inline flow for consistent wrapping
	   across engines. A pair moves intact to the next line; only source or
	   target wider than the complete reading measure can wrap internally. */
	.verse.glossed ruby {
		display: inline-block;
		inline-size: max-content;
		max-inline-size: 100cqi;
		line-height: 0;
		white-space: normal;
		overflow-wrap: anywhere;
		text-align: start;
	}

	.verse.glossed .base {
		/* The permanent token surface supplies the wash's padding. Keeping
		   cancelled inline insets here can split even a fitting word. */
		padding: 0;
		margin-inline: 0;
		white-space: normal;
		overflow-wrap: anywhere;
		line-height: 1.3;
		user-select: text;
	}

	.verse.glossed .shared-base,
	.caption-content {
		display: inline-block;
		inline-size: max-content;
		max-inline-size: 100cqi;
		box-sizing: border-box;
		white-space: normal;
		overflow-wrap: anywhere;
		line-height: 1.35;
	}

	.verse.glossed .shared-base {
		line-height: 1.3;
		/* Include the spaces between selectable words, not just their letters. */
		user-select: text;
	}

	.verse.glossed .token {
		/* A word never inherits the containing citation's trailing paint. */
		--selection-block-end: var(--word-selection-block-end);
		max-inline-size: 100cqi;
	}

	.verse.glossed rt {
		display: inline;
		white-space: normal;
		overflow-wrap: anywhere;
		line-height: 1.35;
	}

	.verse.glossed rt::before {
		/* A non-selectable inline break gives the pair the larger half's
		   intrinsic width without inserting newlines into copied Latin. */
		content: '\a';
		white-space: pre;
	}

	.token:where(
			:has(> button.word:hover),
			:has(> button.word:focus-visible),
			.word-selected
		)::before {
		content: '';
		position: absolute;
		/* Cover half the mode's inter-word space with a little rounding room.
		   The focused word stacks above adjacent washes; its inset ring stays
		   clear of their letters. This changes paint only, not word spacing. */
		inset-block: var(--word-selection-block-start) var(--selection-block-end);
		inset-inline: var(--word-selection-inline);
		border-radius: 0.172em;
		background: var(--wash);
		z-index: -1;
	}

	/* A shared alignment is one reading unit even though every Latin word
	   remains an independent analysis target. Painting each child separately
	   produced two touching rounded chips and let their overflow perturb native
	   ruby placement. Suppress those child surfaces and paint one inert wash on
	   the wrapper, from the Latin through the shared gloss. */
	.token-group .token::before {
		display: none;
	}

	.token-group:where(
			:has(button.word:hover),
			:has(button.word:focus-visible),
			:has(button.word.selected)
		)::before {
		content: '';
		position: absolute;
		inset-block: var(--word-selection-block-start) var(--word-selection-block-end, 0px);
		inset-inline: var(--word-selection-inline);
		border-radius: 0.172em;
		background: var(--wash);
		z-index: -1;
	}

	.token-group:has(button.word.selected)::before {
		background: var(--wash-strong);
	}

	.token-group:has(button.word:focus-visible)::before {
		outline: 2px solid var(--rubric);
		outline-offset: -2px;
	}

	.token.word-selected::before {
		/* Persistent selection outranks transient hover and focus. `:where()`
		   deliberately keeps the shared surface rule less specific: otherwise
		   desktop hover and the sticky hover left by a phone tap dilute this
		   strong wash back to the ordinary affordance colour. */
		background: var(--wash-strong);
	}

	/* On the word under analysis the gloss is the thing being read, and the
	   strong wash is too close to the soft ink for text this size (4.0:1).
	   Primary ink both clears AA and matches where the reader is looking.
	   Guarded by tests/contrast.spec and the axe sweep. */
	button.word.selected rt,
	.token-group:has(button.word.selected) rt {
		color: var(--ink);
	}

	/* The ring belongs to the same permanent token surface as its wash, not
	   to the button's browser outline. It is therefore visible without ever
	   changing the line box or stealing space from neighbouring words. */
	button.word:focus-visible {
		outline: none;
	}

	.token:has(> button.word:focus-visible) {
		position: relative;
		z-index: 2;
	}

	/* Drawn INSIDE the wash, on its own edge. Offset outward by even 1px and
	   two things go wrong at once: the page shows through between the tint
	   and the ring, and the ring reaches into the words on either side —
	   the gap between two words is a space, and there is not a pixel of it
	   to spare (owner, 2026-08-09). A negative offset the width of the
	   ring puts its outer edge exactly on the tint's, so the focused word
	   is one chip and takes no more room than it did unfocused. */
	.token:has(> button.word:focus-visible)::before {
		outline: 2px solid var(--rubric);
		outline-offset: -2px;
	}

	ruby {
		ruby-position: under;
		/* A word and its gloss share a column as wide as the LONGER of
		   them, and ruby's default is to centre both in it. Mid-line that
		   is invisible; at the head of a line it is not — "Fiat" over
		   "niech się stanie" was pushed 26px into its column and read as a
		   deliberate indent, which is what the owner saw. Aligned to the
		   start instead, so every word begins where its column begins and
		   every gloss begins under its own word, which is how a printed
		   interlinear is set anyway. The slack all falls to the right of
		   whichever of the two is shorter.

		   Prefixed for WebKit; where neither is honoured the layout
		   degrades to the centred version, which is what it was. */
		-webkit-ruby-align: start;
		ruby-align: start;
	}

	/* Upright, and larger. The gloss is read WORD BY WORD, in short bursts,
	   at the size of a footnote — and EB Garamond's italic at 12.7px is too
	   light for that, which is what made it hard to read. It is already
	   told apart from the Latin by size and by colour; the slope was doing
	   no work the other two were not. */
	rt {
		font-size: 0.64em;
		color: var(--ink-soft);
		letter-spacing: 0.01em;
		/* The gloss is apparatus, not text: a selection swept across the
		   verse must copy the LATIN alone, not "Dadaj mihimi" — the
		   annotation excluded itself from every selection the moment it
		   was allowed into one (the owner pasted the result). */
		user-select: none;
		-webkit-user-select: none;
	}

	/* A rubric is not another line of the prayer: it is a different voice,
	   in red, with a rule down its edge. It takes a step more air above it
	   than one line of a prayer takes from the next — the margins collapse,
	   so this is the one that decides the gap. */
	.rubric {
		/* Base rhythm for prose and bare Latin. Adjacent interlinear verses
		   have their own spacing adjustment below. Tests compare visible ink
		   on both sides, not just the margins of these boxes. */
		margin: calc(var(--reading) * (1 + var(--gloss-gap))) 0 calc(var(--reading) * 1);
		border-inline-start: 2px solid var(--rubric);
		padding-inline-start: calc(var(--reading) * 0.621);
	}

	/* EVERY KIND OF TEXT ENDS WHERE THE LATIN ENDS (owner, 2026-08-09).
	   Verse, rubric, narrative and translation all run to the one right
	   edge of the column, so the page has one right margin and not four.
	   None of them carries a measure of its own.

	   That replaced a set of per-block `ch` caps meant to hold each kind
	   of prose to a classical measure, and two things were wrong with
	   them. They stopped the prose some 200px short of the Latin standing
	   directly above it, which a reader takes for a fault rather than for
	   a measure. And `ch` is the width of a zero in whatever font ACTUALLY
	   LOADED: the three numbers that landed within 4px of each other on a
	   Mac landed 40px apart on the Linux runner, and the test written to
	   hold them together is what caught it. A measure tuned in `ch` across
	   three different faces is not a measure, it is a coincidence.

	   The column already bounds the line without any of that: `.page`
	   caps at 896px, so prose reaches about 105 characters at the
	   smallest reading size on the widest screen, and fewer at every
	   larger size. */
	.rubric-la {
		margin: 0;
		color: var(--rubric);
		font-size: calc(var(--reading) * 0.724);
	}

	.rubric-narrative {
		margin: calc(var(--reading) * 0.172) 0 0;
		color: var(--ink-soft);
		font-size: calc(var(--reading) * 0.676);
		line-height: 1.5;
	}

	/* Translations get the same typographic treatment as rubric narratives —
	   a thin vertical hairline with an indent — so the page stays layered
	   text, not cards: red hairline = what happens, neutral = what it means. */
	/* THE TRANSLATION'S TWO HOMES (bilingual is the only mode that renders
	   one, so everything here describes that mode).

	   STACKED — a narrow container, or a phone: the translation sits
	   close under its own verse and clearly further from the next, in a
	   quieter voice than the Latin (a touch smaller, soft ink) because
	   interleaved same-size roman in two languages blurs whose line is
	   whose at a glance. The old spacing compensated for a gloss row that
	   no longer exists in this mode — the mode change retired a year of
	   margin archaeology (0.345, 0.621, the 0.09 paddings) along with the
	   hairline, whose work the alternation now does.

	   COLUMNS — see .bilingual below: the translation becomes a PEER of
	   the Latin, same size, same ink, same leading, position doing all
	   the distinguishing. */
	.seg-extra {
		margin: 0 0 calc(var(--reading-bare) * 0.9);
		padding-inline-start: calc(var(--reading) * 1.379);
	}

	/* The verse gives up part of its own bottom margin when a translation
	   follows: attachment is the point, and margins between siblings
	   collapse to the LARGER one, so the verse's own bottom margin would
	   otherwise hold the translation a full rhythm away. */
	.verse:has(+ .seg-extra) {
		/* Priced from ink measurements AT THE BARE SCALE (repriced
		   2026-08-21 when the bare modes tightened to 1.5 leading — the
		   first price was −0.06 against 1.75's deeper half-leading, and
		   at 1.5 it left 7.6px of ink air, under the 10px the attachment
		   bounds hold). The verse's 1.5 leading leaves ~5px below its
		   last baseline and the translation brings ~4px of its own
		   above; +0.09 of a line lands the ink gap near 12px against
		   ~28 below: attached, unmistakably. */
		margin-bottom: calc(var(--reading) * 0.09);
	}

	.translation {
		margin: 0;
		/* No measure of its own — it ends where the Latin above it ends;
		   see the rule over .rubric-la. This is the block that started
		   that change: capped, it broke at little more than half the width
		   the line above it used, and a psalm verse of 77 characters
		   wrapped where its own Latin had not. */
		color: var(--ink-soft);
		/* 0.9 of the BARE verse above it: the subordinate voice follows
		   the text it translates, and soft ink plus the indent carry the
		   hierarchy that size used to overstate. (Its history in one line:
		   0.724 of the study size until the readability audit of
		   2026-08-20 found it optically ~13px, 0.78 after, and rebased on
		   the bare scale when the modes split — 17.6px today, above the
		   audit's soft-ink floor.) */
		font-size: calc(var(--reading-bare) * 0.9);
		line-height: 1.55;
		white-space: pre-line;
		text-wrap: pretty;
	}

	@media print {
		/* Preserve the initial's rise inside the paragraph at a page break.
		   Its inline zero line-height keeps the Latin and ruby baselines aligned. */
		.verse:has(.initial) {
			padding-top: var(--print-initial-reserve, 0px);
			margin-top: 0 !important;
		}

		/* Screen selection padding cancels its advance with negative margins,
		   but still paints beyond a line-ending word. Paper has no selection
		   wash, so remove that horizontal decoration instead of clipping text. */
		.base {
			padding-inline: 0;
			margin-inline: 0;
		}

		.translation-sources {
			display: none;
		}

		/* Printing preserves the current fold state but omits its control. */
		.repeated-toggle {
			opacity: 0;
		}

		.rubric,
		.litany-pair {
			break-inside: avoid;
		}
		/* Long paragraphs may continue; bounded source units retain their
		   own keep, while each fragment still has ordinary orphan control. */
		.verse,
		.seg-extra {
			break-inside: auto;
		}

		.who {
			break-after: avoid;
			margin: calc(var(--reading) * 0.5) 0 calc(var(--reading) * 0.08) !important;
		}

		.who:has(+ .verse .initial) {
			padding-top: calc(var(--reading) * 0.12);
		}

		.verse {
			line-height: 1.48;
			margin-bottom: calc(var(--reading) * 0.42);
		}

		rt {
			font-size: 0.67em;
		}

		.rubric {
			margin-top: calc(var(--reading) * 0.68);
			margin-bottom: calc(var(--reading) * 0.68);
		}

		.seg-extra {
			break-before: avoid;
			margin: calc(var(--reading) * 0.38) 0 calc(var(--reading) * 0.32);
		}

		.litany-pair {
			grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr) !important;
			column-gap: calc(var(--reading) * 0.38);
		}

		.token::before,
		.token-group::before {
			display: none;
		}

		button.word.selected rt,
		.token-group:has(button.word.selected) rt {
			color: var(--ink-soft);
		}

		button.mark,
		button.mark:hover {
			text-decoration: none;
		}
	}

	/* Even A6 gains more from complete side-by-side responses at this compact
	   face. Stack only on genuinely narrower custom stock, where each column
	   would have less than a useful prayer-book measure. */
	@media print and (max-width: 85mm) {
		.litany-pair {
			grid-template-columns: minmax(0, 1fr) !important;
		}
	}
</style>
