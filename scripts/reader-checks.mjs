// Select cases before scheduling. Cost estimates can add coverage but
// never remove a selected case. Each job and the combined reports must agree.
import { strict as assert } from 'node:assert';
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import timings from './reader-timings.json' with { type: 'json' };

const cli = 'node_modules/playwright/cli.js';
const directory = 'playwright-report';
const planFile = directory + '/plan.json';
const outcomes = directory + '/timings.json';
const groups = {
	hosted:
		'landing privacy reader-preferences reading reading-layout role canon-ordo commemoration-ordo automatic-omissions day-picker-loading deep-links search service-worker stable-resource-cache sheet-focus-return storage-denied word-panel word-card-sources contrast language-detection perf print print-fragmentation theme-fixture reading-announcement-navigation offline',
	offline:
		'reader-preferences folder-addresses offline offline-route-render deep-links word-panel search storage-denied language-detection sheet-focus-return',
	'reader-webkit':
		'fonts interlinear-clipping interlinear-portability pager-layout word-fit ordo-applicability ordo-chant-guidance static-host',
	'reader-firefox':
		'fonts interlinear-clipping interlinear-portability pager-layout word-fit ordo-chant-guidance'
};
// Two workers per job. Reserve time for the build, setup, reporting and
// uneven file sizes within the ten-minute target. These are worker-ms.
const target = 400_000;
const fullFraction = 0.75;
const projects = {
	hosted: 4,
	offline: 8,
	'reader-firefox': 2,
	'reader-webkit': 2,
	'static-host': 1,
	'hosted-sweep': 1
};
// Only these generated families have independent cases and no shared setup.
// Keep other files intact, including future serial suites and their hooks.
const divisible = new Set([
	'enim-order',
	'quinquagesima-constructions',
	'shared-sexagesima-constructions',
	'septuagesima-constructions'
]);

export function expand(paths) {
	const extra = new Set();
	const add = (names) => names.split(' ').forEach((name) => extra.add(name));
	for (const file of paths) {
		if (file.startsWith('tests/')) {
			if (file.endsWith('.spec.ts')) extra.add(file.slice(6, -8));
			else if (file.endsWith('-cases.json')) extra.add(file.slice(6, -11));
			continue;
		}
		if (/^(offline\/|src\/service-worker)|cache|offline|storage/i.test(file))
			add('address-ownership retired-addresses after-reading');
		if (/^src\//.test(file)) {
			if (/menu|library|nav|preferences|layout|\.css$|fonts/i.test(file))
				add('text-size interlinear-wrap pager-layout');
			if (/print|\.css$|fonts/i.test(file)) add('print-associations print-fragmentation');
			if (/ordo|calendar|kalendarium|daypicker|mass|commemoration/i.test(file))
				add(
					'ordo-applicability commemoration-entry-navigation automatic-omissions ordo-chant-guidance'
				);
			if (/word|interlinear|textbody|textflow|lemma|morph/i.test(file))
				add('lemma-paradigms interlinear-wrap interlinear-clipping word-fit');
			if (file.startsWith('src/lib/data/')) add('shipped-reading-edition reading-openings');
		}
	}
	return extra;
}

export function inventory(report) {
	assert.equal(report.errors.length, 0, JSON.stringify(report.errors));
	const rows = [];
	function visit(suites, parents = []) {
		for (const suite of suites) {
			const path = [...parents, suite.title];
			for (const spec of suite.specs)
				for (const test of spec.tests) {
					const { id, file, title, tags, line, column } = spec;
					const project = test.projectName;
					assert(Object.hasOwn(projects, project), 'Unclassified project: ' + project);
					const key = [id, project, file, line, column, ...path.slice(1), title];
					rows.push({ key, project, name: file.replace(/\.spec\.ts$/, ''), tags, test });
				}
			visit(suite.suites ?? [], path);
		}
	}
	visit(report.suites);
	assert(
		rows.length && new Set(rows.map((r) => r.key[0])).size === rows.length,
		'Empty or duplicate inventory'
	);
	return rows;
}

export function selectCommit(rows, paths) {
	const extra = expand(paths);
	const product = expand(paths.filter((path) => !path.startsWith('tests/')));
	const tagged = new Set(rows.filter((r) => r.tags.includes('commit')).map((r) => r.name));
	const selected = [];
	for (const row of rows) {
		const { project, name, tags } = row;
		if (project === 'hosted-sweep') continue;
		const example = tags.includes('commit') && !(name === 'a11y' && project === 'offline');
		const required =
			project === 'static-host' ||
			tags.includes('folder') ||
			groups[project].split(' ').includes(name) ||
			example;
		// A spec with declared examples uses those cases for test-only edits.
		// Changes to the product itself expand even such a file.
		if (!required && !(extra.has(name) && (!tagged.has(name) || product.has(name)))) continue;
		selected.push(row);
	}
	for (const [project, files] of Object.entries(groups)) {
		const known = new Set(rows.filter((row) => row.project === project).map((row) => row.name));
		for (const name of files.split(' '))
			assert(known.has(name), 'Missing required ' + project + ' spec ' + name);
	}
	// A missing tag must not silently empty one of the representative groups.
	for (const name of [
		'pages',
		'ordo',
		'reading',
		'reading-layout',
		'small-screens',
		'a11y',
		'print-associations',
		'ordo-omission-guidance',
		'ordo-applicability',
		'purification-gospel',
		'quinquagesima-constructions'
	])
		assert(tagged.has(name), 'No commit examples for ' + name);
	return selected;
}

function discover(args = []) {
	const json = execFileSync(
		process.execPath,
		[cli, 'test', '--list', '--reporter=json', '--no-deps', ...args],
		{ env: { ...process.env, CI: '1', SCRUTABOR_E2E_NO_SERVER: '1' }, maxBuffer: 64 * 1024 * 1024 }
	);
	return inventory(JSON.parse(json));
}

// Give an unknown file a conservative estimate until the next refresh.
function duration(name, costs) {
	const ms = costs?.[name] ?? 6000;
	assert(Number.isFinite(ms) && ms > 0, 'Invalid timing for ' + name);
	return ms;
}

function cost(rows, estimates) {
	return rows.reduce((ms, { project, name }) => ms + duration(name, estimates[project]), 0);
}

function partition(rows, count, costs) {
	const pieces = [];
	for (const [name, cases] of Map.groupBy(rows, (row) => row.name)) {
		const ms = duration(name, costs);
		const parts = divisible.has(name)
			? Math.min(count, cases.length, Math.ceil((ms * cases.length) / 125_000))
			: 1;
		for (let i = 0; i < parts; i++) {
			const start = Math.round((i * cases.length) / parts);
			const end = Math.round(((i + 1) * cases.length) / parts);
			pieces.push({ name, cases: cases.slice(start, end), weight: (end - start) * ms });
		}
	}

	// Largest pieces first. Separate pieces from one file so Playwright
	// cannot serialize them again on a single worker in the same job.
	const bins = Array.from({ length: count }, () => ({ load: 0, files: new Set(), keys: [] }));
	for (const piece of pieces.sort((a, b) => b.weight - a.weight)) {
		const bin = bins
			.filter((b) => !b.files.has(piece.name))
			.reduce((a, b) => (a.load <= b.load ? a : b));
		bin.load += piece.weight;
		bin.files.add(piece.name);
		bin.keys.push(...piece.cases.map((row) => row.key));
	}
	return bins.filter((bin) => bin.keys.length).map((bin) => bin.keys);
}

function ordered(keys) {
	return keys.map((k) => JSON.stringify(k)).sort();
}

/** @param {Record<string, Record<string, number>>} [estimates] */
export function schedule(rows, full, estimates = timings) {
	/** @type {Record<string, {project: string, keys: (string | number)[][]}>} */
	const jobs = {};
	for (const [project, limit] of Object.entries(projects)) {
		if (!full && project === 'hosted-sweep') continue;
		const cases = rows.filter((row) => row.project === project);
		assert(cases.length, 'Missing project ' + project);
		const count = full ? limit : Math.min(limit, Math.ceil(cost(cases, estimates) / target));
		const batches = partition(cases, count, estimates[project]);
		if (full) assert.equal(batches.length, limit, 'Incomplete full matrix for ' + project);
		batches.forEach((keys, i) => {
			const lane = project + (batches.length === 1 ? '' : '-' + (i + 1));
			jobs[lane] = { project, keys };
		});
	}
	assert.deepEqual(
		ordered(Object.values(jobs).flatMap((j) => j.keys)),
		ordered(rows.map((r) => r.key))
	);
	return jobs;
}

/** @param {Record<string, Record<string, number>>} [estimates] */
export function fullJobs(rows, estimates = timings) {
	return schedule(rows, true, estimates);
}

// One path policy for local checks, branch pushes and pull requests.
// Changes outside the recognized tree also need complete coverage.
export function requiresFull(file) {
	return (
		/^(?:\.github\/|package[^/]*\.json$|\.nvmrc$|[^/]*config\.[^/]*$|scripts\/|offline\/|src\/service-worker|src\/lib\/loaders|tests\/(?:fixtures|interlinear-geometry|shared-gloss)\.ts$)/.test(
			file
		) ||
		!(
			/^(src|static|offline|scripts|tests|\.github)\//.test(file) ||
			/^[^/]+(?:\.md|\.json|config\.[a-z]+)$/.test(file) ||
			file.startsWith('.') ||
			file === 'LICENSE'
		)
	);
}

/** @param {Record<string, Record<string, number>>} [estimates] */
export function chooseScope(rows, selected, files, force = false, estimates = timings) {
	if (force) return 'requested';
	if (files.some(requiresFull)) return 'shared';
	if (cost(selected, estimates) >= fullFraction * cost(rows, estimates)) return 'cost';
	return 'commit';
}

function git(...args) {
	return execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
}

function changed(base) {
	const revision = git('rev-parse', '--verify', '--end-of-options', base + '^{commit}');
	const files = (...args) => git('diff', '--name-only', '--no-renames', '-z', revision, ...args);
	// Hosted checks compare immutable commits. Local plans include uncommitted edits.
	const diff =
		process.env.GITHUB_ACTIONS === 'true'
			? files('HEAD')
			: files() + git('ls-files', '--others', '--exclude-standard', '-z');
	return diff.split('\0').filter(Boolean);
}

function inputs(base) {
	assert(base, 'Provide the previous commit or --full');
	const force = base === '--full';
	const files = force ? [] : changed(base);
	const rows = discover();
	const selected = selectCommit(rows, files);
	const reason = chooseScope(rows, selected, files, force);
	return { rows, selected, reason };
}

function plan(base) {
	const { rows, selected, reason } = inputs(base);
	const full = reason !== 'commit';
	const jobs = full ? fullJobs(rows) : schedule(selected, false);
	console.log('Scope:', reason, 'Selected:', selected.length, 'Inventory:', rows.length);
	const matrix = Object.entries(jobs).map(([name, { project, keys }]) => {
		console.log(name, keys.length);
		return { name, project };
	});
	mkdirSync(directory, { recursive: true });
	writeFileSync(
		planFile,
		JSON.stringify({ revision: process.env.GITHUB_SHA ?? 'local', full, reason, jobs })
	);
	if (process.env.GITHUB_OUTPUT)
		appendFileSync(
			process.env.GITHUB_OUTPUT,
			'matrix=' +
				JSON.stringify({ include: matrix }) +
				'\nfull=' +
				full +
				'\nreason=' +
				reason +
				'\n'
		);
}

// The JSON reporter groups files in first-seen project order. Filtering out
// part of an earlier project changes that order. Check the planned identities
// first, then compare execution with the exact filtered collection in order.
export function collection(keys, options) {
	const selected = discover(options).map((r) => r.key);
	assert.deepEqual(ordered(selected), ordered(keys), 'Filter changed planned cases');
	return selected;
}

export function verify(keys, report) {
	const observed = inventory(report);
	assert.deepEqual(
		observed.map((r) => r.key),
		keys,
		'Unexpected test inventory or order'
	);
	assertPassed(observed);
}

function assertPassed(observed) {
	for (const { test, key } of observed) {
		assert.equal(test.status, 'expected', key.join(' '));
		assert.deepEqual(
			test.results.map((r) => r.status),
			['passed'],
			key.join(' ')
		);
	}
}

// Each worker has already verified the exact filtered order. Independently
// check the union against fresh discovery, including the commit selection
// when a full run supplies both results.
export function verifyReports(plan, reports, rows, selected, revision, full) {
	assert.equal(plan.revision, revision, 'Wrong plan revision');
	assert.equal(plan.full, full, 'Wrong coverage');
	const names = Object.keys(plan.jobs).sort();
	assert.deepEqual(Object.keys(reports).sort(), names, 'Missing or unexpected reports');
	const actual = [];
	for (const name of names) {
		const report = reports[name];
		assert.equal(report.config.metadata.revision, revision, 'Wrong report revision for ' + name);
		const observed = inventory(report);
		assertPassed(observed);
		const keys = observed.map((r) => r.key);
		const job = plan.jobs[name];
		assert(
			observed.every((r) => r.project === job.project),
			'Wrong project for ' + name
		);
		assert.deepEqual(ordered(keys), ordered(job.keys), 'Unexpected cases for ' + name);
		actual.push(...keys);
	}
	const covered = new Set(ordered(actual));
	assert(
		actual.length && new Set(actual.map((key) => key[0])).size === actual.length,
		'Empty or duplicate results'
	);
	assert(
		selected.length && selected.every((r) => covered.has(JSON.stringify(r.key))),
		'Missing commit coverage'
	);
	assert.deepEqual(
		ordered(actual),
		ordered((full ? rows : selected).map((r) => r.key)),
		'Unexpected combined coverage'
	);
	return actual.length;
}

function audit(base, folder) {
	const revision = process.env.GITHUB_SHA;
	assert(revision && revision === git('rev-parse', 'HEAD'), 'Wrong checkout');
	const { rows, selected, reason } = inputs(base);
	const plan = JSON.parse(readFileSync(planFile, 'utf8'));
	assert.equal(plan.reason, reason);
	const full = reason !== 'commit';
	assert.deepEqual(plan.jobs, schedule(full ? rows : selected, full), 'Plan changed');
	const reports = Object.fromEntries(
		readdirSync(folder).map((dir) => {
			assert(dir.startsWith('e2e-timings-'), 'Unexpected report ' + dir);
			return [
				dir.slice('e2e-timings-'.length),
				JSON.parse(readFileSync(folder + '/' + dir + '/timings.json', 'utf8'))
			];
		})
	);
	const count = verifyReports(plan, reports, rows, selected, revision, full);
	const summary =
		'Verified ' +
		count +
		' cases exactly once, including ' +
		selected.length +
		' commit cases on ' +
		revision +
		' (' +
		reason +
		')';
	console.log(summary);
	if (process.env.GITHUB_STEP_SUMMARY)
		appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
	if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'full=' + full + '\n');
}

function run(lane) {
	const { revision, full, jobs } = JSON.parse(readFileSync(planFile, 'utf8'));
	assert.equal(revision, process.env.GITHUB_SHA ?? 'local');
	const local = ['chromium', 'webkit', 'firefox'].includes(lane);
	assert(!local || !full, 'Use the regular Playwright suite for a complete local run');
	const entries = local
		? Object.values(jobs).filter((j) =>
				j.project.startsWith('reader-') ? j.project === 'reader-' + lane : lane === 'chromium'
			)
		: [jobs[lane]];
	assert(entries.length && entries.every((j) => j?.keys.length), 'Missing job ' + lane);
	const args = [
		cli,
		'test',
		'--no-deps',
		'--workers=' + (local ? (lane === 'chromium' ? 9 : 5) : 2)
	];
	const keys = entries.flatMap((j) => j.keys);
	const list = directory + '/' + lane + '.txt';
	writeFileSync(
		list,
		keys.map(([, p, f, , , ...titles]) => ['[' + p + ']', f, ...titles].join(' › ')).join('\n')
	);
	if (!local) args.push('--project=' + entries[0].project);
	args.push('--test-list=' + list);
	const expected = collection(keys, args.slice(4));
	const env = {
		...process.env,
		CI: '1',
		SCRUTABOR_E2E_PREBUILT: '1',
		SCRUTABOR_E2E_NO_SERVER: entries[0].project === 'offline' ? '1' : '0'
	};
	const result = spawnSync(process.execPath, args, { env, stdio: 'inherit' });
	assert.equal(result.status, 0, 'Playwright failed');
	const report = JSON.parse(readFileSync(outcomes, 'utf8'));
	assert.equal(report.config.metadata.revision, revision);
	if (local) {
		writeFileSync(directory + '/' + lane + '.json', JSON.stringify(report));
	}
	verify(expected, report);
	console.log('Verified', keys.length, 'cases for', lane);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const [, , command, argument] = process.argv;
	if (command === 'plan') plan(argument);
	else if (command === 'run') run(argument);
	else if (command === 'audit') audit(argument, process.argv[4]);
	else throw Error('Expected plan, run or audit');
}
