<script lang="ts">
	// Every Ordo occurrence has a date. Only a Mass belonging to that date can
	// override its default; undated reading belongs to the formulary catalogue.
	import { untrack } from 'svelte';
	import { ownsLocation, pageUrl } from '$lib/url';
	import { replaceState } from '$app/navigation';
	import { browser } from '$app/environment';
	import { M, type Lang } from '$lib/i18n';
	import DayPickerDialog from '$lib/components/DayPickerDialog.svelte';
	import { chooseDay, proper, rememberChoice, storedChoice } from '$lib/proper.svelte';
	import {
		DAY_PARAM,
		MASS_PARAM,
		resolveOrdoChoice,
		writeOrdoChoice,
		type OrdoChoice
	} from '$lib/ordo-choice';
	import { isCivilDate, isoDate } from '$lib/kalendarium';
	import { dayById } from '$lib/proprium';
	import { commemorationTitle } from '$lib/corpus-metadata';
	import { commemorationName } from '$lib/commemorationes';

	let { lang, route }: { lang: Lang; route: string } = $props();
	const msgs = $derived(M[lang]);

	let chosen = $state('');
	let selectedDate = $state<string | null>(null);
	let applied = $state(false);
	let invalid = $state(false);
	let open = $state(false);
	let todayDate = $state(browser ? isoDate(new Date()) : '');

	const day = $derived(dayById(chosen));
	const shown = $derived.by(() => {
		if (!applied) return msgs.dayLoading;
		if (day) {
			const partial = day.partial ? ` ${msgs.dayPartial}` : '';
			return `${day.title[lang]}${partial}`;
		}
		if (selectedDate && !resolveOrdoChoice(selectedDate)?.mass) return msgs.dayPicker.dateOnly;
		return msgs.dayNone;
	});

	const dateShown = $derived(
		selectedDate
			? new Intl.DateTimeFormat(lang === 'pl' ? 'pl-PL' : 'en-GB', {
					day: 'numeric',
					month: 'long',
					year: 'numeric'
				}).format(new Date(`${selectedDate}T12:00:00`))
			: ''
	);

	function honour(choice: OrdoChoice, remember: boolean): void {
		chosen = choice.mass ?? '';
		selectedDate = choice.date;
		applied = true;
		if (remember) rememberChoice(choice);
		// Language remains a location-effect dependency even when the current
		// body is already settled and no load is needed on this invocation.
		const language = lang;
		// Word/segment history changes do not choose a different Mass. Keep an
		// already settled body mounted, including its focused word. Untracked:
		// payload arrival must not become a dependency of the location effect.
		const settled = untrack(
			() =>
				choice.mass !== null &&
				proper.date === choice.date &&
				proper.day === choice.mass &&
				!proper.loading &&
				!proper.failed &&
				!proper.unwritten &&
				proper.payload?.day === choice.mass &&
				proper.payload?.lang === language
		);
		if (!settled) void chooseDay(choice, language);
	}

	// A deliberate URL wins, then today's unexpired memory, then today's civil
	// date. Invalid links are answered once and never allowed to poison memory.
	let locationFrame = 0;
	function cancelLocationFrame(): void {
		cancelAnimationFrame(locationFrame);
		locationFrame = 0;
	}

	function publishChoice(choice: OrdoChoice): void {
		if (!ownsLocation(route)) return;
		const ownedRoute = route;
		const url = pageUrl();
		const original = url.href;
		writeOrdoChoice(url, choice);
		// The router is not ready during hydration. Do not let this deferred
		// update overwrite a word selection or navigation made in the meantime.
		locationFrame = requestAnimationFrame(() => {
			locationFrame = 0;
			if (ownsLocation(ownedRoute) && pageUrl().href === original && url.href !== original) {
				replaceState(url, {});
			}
		});
	}

	export function applyFromLocation(): void {
		if (!browser) return;
		cancelLocationFrame();
		// The router may still have this picker mounted after Back or Forward
		// has already selected a different page's address.
		if (!ownsLocation(route)) return;
		todayDate = isoDate(new Date());
		const params = pageUrl().searchParams;
		const named = params.get(DAY_PARAM);
		const mass = params.get(MASS_PARAM);
		invalid = false;
		if (named !== null || mass !== null) {
			const choice = named === null ? null : resolveOrdoChoice(named, mass);
			invalid = choice === null;
			honour(
				choice ?? { date: named && isCivilDate(named) ? named : todayDate, mass: null },
				choice !== null
			);
			if (choice) publishChoice(choice);
			return;
		}
		const choice = storedChoice() ?? resolveOrdoChoice(todayDate)!;
		honour(choice, true);
		publishChoice(choice);
	}

	$effect(() => {
		applyFromLocation();
		return cancelLocationFrame;
	});

	function onHashChange(): void {
		applyFromLocation();
	}

	function pick(choice: OrdoChoice): void {
		if (!browser || !ownsLocation(route)) return;
		cancelLocationFrame();
		invalid = false;
		honour(choice, true);
		const url = pageUrl();
		writeOrdoChoice(url, choice);
		if (browser) replaceState(url, {});
		open = false;
	}
</script>

<svelte:window onhashchange={onHashChange} onpopstate={applyFromLocation} />

<div class="picker day row requires-script" class:on={!!chosen || !!selectedDate}>
	<span class="label smallcaps">{msgs.dayLabel}</span>
	<button
		type="button"
		class="day-open"
		aria-label={applied ? `${msgs.dayPicker.open} — ${shown}` : `${msgs.dayLabel} — ${shown}`}
		aria-describedby={applied && dateShown ? 'day-date' : undefined}
		aria-haspopup="dialog"
		aria-expanded={open}
		aria-busy={!applied}
		disabled={!applied}
		onclick={() => (open = true)}
	>
		<span class="choice-copy">
			<span id="day-value" class="choice-title">{shown}</span>
			{#if dateShown || !applied}
				<span id="day-date" class="choice-date" aria-hidden={!applied}>{dateShown || '\u00a0'}</span
				>
			{/if}
		</span>
		<svg
			class="calendar-icon"
			class:dated={!!dateShown || !applied}
			viewBox="0 0 20 20"
			aria-hidden="true"
			focusable="false"
		>
			<rect x="3" y="4.5" width="14" height="12.5" rx="1.75"></rect>
			<path d="M6.5 2.75v3.5M13.5 2.75v3.5M3 8h14"></path>
		</svg>
	</button>
	<span class="states" aria-live="polite">
		{#if applied}
			{#if invalid}
				<span class="state">{msgs.dayPicker.invalidChoice}</span>
			{:else if proper.slow}
				<span class="state smallcaps">{msgs.dayLoading}</span>
			{:else if proper.failed}
				<span class="state smallcaps">{msgs.dayFailed}</span>
			{:else if proper.unwritten}
				<span class="state smallcaps">{msgs.dayUnwritten}</span>
			{:else if chosen && proper.payload?.day === chosen}
				<span class="sr-only">{shown} — {msgs.dayInPlace}</span>
			{/if}
			<!-- An occurrence the corpus acknowledges on a date without a represented
			     Mass: said, never assembled or substituted. -->
			{#if !proper.loading}
				{#each proper.occurrences as occurrence (occurrence.id)}
					<span class="state commemoration-only"
						>{msgs.dayCommemorationOnly.replace(
							'{title}',
							commemorationTitle(occurrence.id, lang)
						)}</span
					>
				{/each}
				<!-- A required commemoration this edition cannot yet supply makes the Mass
				     incomplete: said as such, never shown as a Mass without commemoration. -->
				{#each proper.commemorationVariants as variant (variant.situation)}
					{#each variant.unavailable as omitted (omitted.id)}
						<span class="state commemoration-unavailable"
							>{msgs.dayCommemorationUnavailable
								.replace(
									'{where}',
									variant.described && variant.situation !== 'lecta'
										? msgs.commemorationWhere[variant.situation]
										: msgs.commemorationWhere.mass
								)
								.replace('{title}', commemorationTitle(omitted.id, lang))}</span
						>
					{/each}
					<!-- A required commemoration resolved to a formulary whose orations this edition
					     does not yet carry: named as its heading names it, or by its own title where
					     that formulary is not in this edition (an Ember day of Advent), never left out. -->
					{#each variant.missing as owed (owed.commemoration.id)}
						<span class="state commemoration-missing"
							>{msgs.dayCommemorationMissing.replace(
								'{title}',
								commemorationName(owed.commemoration.id, owed.formulary, lang)
							)}</span
						>
					{/each}
				{/each}
			{/if}
		{/if}
	</span>
</div>

{#if open}
	<DayPickerDialog
		{lang}
		{chosen}
		{selectedDate}
		{todayDate}
		onpick={pick}
		onclose={() => (open = false)}
	/>
{/if}

<style>
	@media screen {
		.picker.day {
			min-width: 0;
			flex: 1;
		}
		.day .label {
			display: none;
		}
		.picker.day .day-open {
			font: inherit;
			min-height: 44px;
			line-height: 1.25;
			gap: 0.55rem;
			padding: 0;
			margin: 0;
		}
		.day .calendar-icon {
			order: -1;
			color: var(--accent);
			width: 1.1rem;
			height: 1.1rem;
		}
		.picker.day .choice-title {
			font-weight: 600;
			color: var(--ink);
			white-space: normal;
			overflow-wrap: anywhere;
		}
		.picker.day .choice-copy {
			display: flex;
			flex-wrap: wrap;
			align-items: baseline;
			gap: 2px 0.5em;
		}
		.day .choice-date {
			font-size: 0.92em;
		}
		.day .choice-date::after {
			content: '';
			display: inline-block;
			width: 0.4em;
			height: 0.4em;
			vertical-align: middle;
			border-right: 1px solid;
			border-bottom: 1px solid;
			transform: translateY(-0.1em) rotate(45deg);
			margin: 0 0.4em 0 0.7em;
		}
		.day .states:has(.state) {
			display: block;
			font-weight: 450;
			line-height: 1.4;
			padding-bottom: 0.5rem;
		}
		.day .state {
			display: block;
			font-size: 0.95em;
			letter-spacing: normal;
			margin: 0;
		}
		@media (max-width: 649px) {
			.day .choice-date {
				position: absolute;
				width: 1px;
				height: 1px;
				overflow: hidden;
				clip-path: inset(50%);
			}
		}
	}
	.picker {
		position: relative;
	}

	.day-open {
		display: inline-flex;
		align-items: center;
		gap: 0.95rem;
		max-width: 100%;
		appearance: none;
		border: 0;
		background: transparent;
		color: var(--ink-soft);
		font: inherit;
		font-size: 0.92rem;
		text-align: start;
		padding: 0.28rem 0;
		margin-block: -0.23rem;
		cursor: pointer;
	}

	.choice-copy {
		display: grid;
		row-gap: 0.2rem;
		min-width: 0;
	}

	.choice-title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.choice-date {
		font-size: 0.8rem;
		font-weight: 400;
		color: var(--ink-soft);
		line-height: 1.25;
	}

	.calendar-icon {
		flex: 0 0 auto;
		align-self: center;
		width: 1rem;
		height: 1rem;
		fill: none;
		stroke: currentcolor;
		stroke-width: 1.35;
		stroke-linecap: round;
		stroke-linejoin: round;
		transition: color 120ms ease;
	}

	.calendar-icon.dated {
		transform: translateY(-0.08rem);
	}

	.day-open:disabled {
		cursor: progress;
	}

	.day-open:not(:disabled):hover .calendar-icon {
		color: var(--rubric);
	}

	.picker.on .choice-title {
		color: var(--rubric);
		font-weight: 600;
	}

	.state {
		margin-inline-start: 0.5rem;
		font-size: 0.72rem;
		letter-spacing: 0.1em;
		color: var(--ink-soft);
	}

	@media print {
		.day-open {
			padding: 0;
			margin: 0;
			font-size: 6.5pt;
			color: var(--ink);
			cursor: default;
		}

		.calendar-icon,
		.state {
			display: none;
		}
	}
</style>
