# Doce Nos

_Prayer in Latin with understanding._

[docenos.org](https://docenos.org) · _Domine, doce nos orare_ (Lk 11:1)

A reading and prayer companion for Latin sacral texts — the traditional
Roman liturgy (1962) first, the Church's common prayers next — in which
the text itself is the interface: every Latin word can be tapped for its
lemma, full morphological analysis, gloss, and an explanation of its
function in the sentence — _why Deo and not Deum_. Liturgical rubrics
carry a narrative layer describing what is happening at the altar.

**Status: working edition.** The complete Ordinary of the 1962 Mass —
from the prayers at the foot of the altar through the Last Gospel — plus
the prayers after low Mass and a growing shelf of common prayers, fully
annotated in Polish and English. The annotated data lives in
[docenos-corpus](https://github.com/docenos/docenos-corpus), where
every analysis carries sources, confidence, and review state.

## Site layout

One origin, one build, two surfaces:

- **`/`** — the landing pages (`/pl`, `/en`): what Doce Nos is, the
  offline download, and the privacy page (`/pl/privacy`, `/en/privacy`).
  The root is a language router that redirects before first paint.
- **`/app`** — the book itself, with its own language router at `/app/`
  and every reading surface beneath it (`/app/pl`, `/app/pl/ordo`,
  `/app/pl/lemma?l=oro`, …). The web-app manifest and the service worker
  are scoped to `/app/`, so the installable, offline-capable thing is
  the book alone — a landing edit never touches a reader's offline copy.

## Reading model

- **Today** opens with the first Mass in this edition on or after the
  device's local date. The date opens the calendar. Ordo Missæ follows
  the displayed date. A short prayer list sits beside recent bookmarks
  or a selection for reflection. All sections opens the full index.
- **Reading modes** offer Latin, bilingual text or interlinear glosses.
  Translations sit below the Latin on a narrow screen. The settings
  button opens text size, spacing, line numbers and appearance.
- **Tap any word** at any level for the full three-layer analysis: the
  dictionary entry (head, senses, lemma notes), the parse rendered from
  structured morphology, and the contextual note for this sentence.
  Cross-references jump to the related word; grammar terms in the parse
  line link to concept pages.
- **Ordo Missæ flow** (`/app/pl/ordo`) — the whole order of Mass in six
  movements, with the reader's own part chosen: in the pew, server, or
  priest. Choose a date, initially today; the supported calendar supplies
  its formulary. On days with several Masses, choose the Mass as well.
  Date and Mass stay together in shared links and between movements.
  Missing calendar entries are not replaced by the preceding Sunday's Mass.
- **Formulary catalogue** (`/app/pl/formularium`) — browse and search the
  texts independently of a date, for reading and study. This does not change
  the dated Mass selected in the Ordo.
- **Lemma pages** (`/app/pl/lemma?l=oro`) with a concordance — every place
  the word appears across the texts, each occurrence a deep link that
  opens the reading view on that word.
- **Book search** ranks familiar and Latin titles first, remembered text
  passages second, and grammatical analysis last. Matching ignores case and
  diacritics, tolerates small spelling mistakes, and links passages to their
  exact segment.
- **Grammar pages** (`/app/pl/grammatica`) — the cases, moods, and
  constructions of the prayers, every example drawn from the corpus.
- Polish and English interfaces, light and dark themes, and typography
  treated as a feature: EB Garamond with real interlinear ruby
  annotations. The word panel follows bottom-sheet conventions: back
  closes it, tapping outside dismisses it, and the URL always deep-links
  to the open word.
- **A copy to keep** — `npm run build:offline` assembles the whole book
  as a folder (and `-- --zip` as `DoceNos-v<version>.zip`) that runs from a disk
  with no server at all. Each release attaches the zip as an asset, and
  the landing links the latest release's copy directly.

## Development

```bash
npm ci
npm run dev            # dev server
npm run check          # svelte-check
npm run lint           # prettier + eslint + stylelint
npm run test:unit      # vitest (rendering logic, data-snapshot consistency)
npm run test:e2e       # playwright against the built site, the offline folder and a static host
npm run build          # static site into build/
npm run build:offline  # the downloadable folder into build-offline/
```

The actual-PDF print checks require Poppler's `pdftotext`: install
`poppler-utils` on Ubuntu or `poppler` on macOS before running the unit and
browser suites. Missing PDF text extraction fails the suites; CI installs it explicitly.

CI runs lint, check, build, and both test suites on every push. The
`static-host` Playwright project serves `build/` with the static host's own
rules (`scripts/static-host.ts`) — the deployed tree, not SvelteKit's
preview — for history traversal, redirects and the service worker.

SvelteKit with the static adapter — the site prerenders completely; every
text page is plain HTML before any JavaScript runs. No backend. Runtime
dependencies are deliberately minimal.

### Reader data

The default source is the sibling checkout `../docenos-corpus`. Set
`DOCENOS_CORPUS` to use another local checkout.

`scripts/vendor-corpus.mjs` mirrors the corpus reader edition under
`src/lib/data/`. Shared Latin and analysis data live in the neutral base;
`languages/<lang>/` holds a separate manifest, text layers, lexicon senses and
citations, titles, aliases and search concordance for each target language. A
language manifest may list any complete subset of the Latin texts, so adding
one translated prayer neither edits the other languages nor requires
translating the remaining corpus.

JSON keeps one logical record per line and uses descriptive paths. A reading
loads one neutral text, one matching language text and that language's shared
resources, then caches them independently. `concordance.json` maps Latin
lemmata and normalized forms to stable text, segment and word addresses; each
language package carries the corresponding index for its translations. Search
loads those small indexes first, then opens only candidate text files. The same
root and language manifests are package recipes for a mobile client or for
offline archives containing only selected languages.

## License

[AGPL-3.0](LICENSE). The liturgical texts and annotations come from
[docenos-corpus](https://github.com/docenos/docenos-corpus)
(CC BY-SA 4.0).

## Browser checks

Branch pushes and pull requests run one workflow. It builds both editions once, runs
quality and unit checks alongside the browser jobs, then checks their combined results.
The planner selects the usual commit cases first. Shared infrastructure, unclassified
changes, a missing base or a selection costing at least 75% of the complete suite use
the full matrix. Manual full runs, version tags and nightly checks of unverified main
revisions also run all six Playwright projects.

From a clean install, set `BASE` to the previous branch tip, or use `HEAD` while editing.

```sh
npm run build:offline
node scripts/reader-checks.mjs plan "${BASE:-HEAD}"
```

For `Scope: commit`, run the three engines in order.

```sh
node scripts/reader-checks.mjs run chromium
node scripts/reader-checks.mjs run webkit
node scripts/reader-checks.mjs run firefox
```

For any other scope, run `SCRUTABOR_E2E_PREBUILT=1 CI=1 npm run test:e2e` on the same
build. Use `node scripts/reader-checks.mjs plan --full` to inspect the full matrix.

Keep the static and downloaded editions independent. Mark representative cases within
generated families with Playwright metadata `{ tag: '@commit' }`. Whole spec groups
and additional coverage by changed area are in `scripts/reader-checks.mjs`.

Both plans balance files by expected duration and split only explicitly independent
case families. Commit jobs target 400 seconds of combined worker time per group, with
two workers per job. The full matrix fixes the upper bounds at eight offline groups,
four hosted, two Firefox, two WebKit, one static host and one full-only typography sweep.
To refresh `scripts/reader-timings.json`, group a successful full run's Playwright
results by project and spec name without the `.spec.ts` suffix. Store the mean case
duration in milliseconds rounded to a positive integer. An unknown case costs six
seconds until the next refresh. Estimates can expand coverage and never remove cases.

Every job checks its filtered collection and execution order. The final audit checks
the native reports against fresh discovery on the same revision, including the commit
selection within a full run. Each ID must pass exactly once. Successful branch checks
record `refs/ci-stage/<SHA>`. Only complete checks also record `refs/ci-green/<SHA>`,
required for production.

### Recheck a hosted run

Use a clean checkout of the tested commit, `npm ci` and the GitHub CLI. Pick a
trusted successful run in this repository while its build is available (one day).
Set `RUN_ID` to its Actions run ID and `BASE` to the branch tip immediately
before the push, which may be several commits back. For a pull request use the
base SHA of the tested merge. For a forced run (`requested`), use `BASE=--full`.

```sh
export GITHUB_SHA="$(gh run view "$RUN_ID" --json headSha --jq .headSha)"
gh run download "$RUN_ID" -n e2e-build
tar -xzf e2e-build.tgz
gh run download "$RUN_ID" -p 'e2e-timings-*' -D reports
GITHUB_ACTIONS=true node scripts/reader-checks.mjs audit "$BASE" reports
```

Keep each report in its own artifact directory. The audit uses the archived
plan, compares the checkout to the run SHA and rediscovers the expected cases.
Check the quality job separately. A local audit never writes deployment refs.
