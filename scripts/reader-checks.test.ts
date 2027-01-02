import { expect, it } from 'vitest';
import {
	chooseScope,
	expand,
	fullJobs,
	inventory,
	requiresFull,
	schedule,
	verify,
	verifyReports
} from './reader-checks.mjs';

const item = {
	id: 'scenario',
	file: 'pages.spec.ts',
	title: 'rollover',
	line: 42,
	column: 1,
	tests: [{ projectName: 'hosted', status: 'expected', results: [{ status: 'passed' }] }]
};
const report = { errors: [], suites: [{ title: 'pages', specs: [item] }] };
const keys = [['scenario', 'hosted', 'pages.spec.ts', 42, 1, 'rollover']];

it('checks the complete run against the planned cases', () => {
	verify(keys, report);
	expect(() => verify([...keys, ...keys], report)).toThrow();
	expect(() => verify(keys, { ...report, errors: ['discovery failed'] })).toThrow();
	expect(() => inventory({ errors: [], suites: [] })).toThrow();
	expect(() => inventory({ ...report, suites: [...report.suites, ...report.suites] })).toThrow();
	expect(() =>
		verify(keys, { ...report, suites: [{ title: 'pages', specs: [{ ...item, line: 43 }] }] })
	).toThrow();
});

it('rejects skipped, failed or repeated results', () => {
	for (const states of [['skipped'], ['failed'], ['failed', 'passed'], []]) {
		const changed = structuredClone(report);
		changed.suites[0].specs[0].tests[0].results = states.map((status) => ({ status }));
		expect(() => verify(keys, changed)).toThrow();
	}
});

it('combines risks from multiple changed paths', () => {
	const more = expand([
		'src/lib/components/Library.svelte',
		'src/lib/components/WordCard.svelte',
		'src/routes/ordo/+page.svelte',
		'src/service-worker.ts',
		'tests/new.spec.ts'
	]);
	for (const name of ['text-size', 'word-fit', 'ordo-applicability', 'address-ownership', 'new'])
		expect(more.has(name)).toBe(true);
});

it('preserves filtered collection order across suites', () => {
	const second = { ...item, id: 'next', title: 'another prayer' };
	const observed = { errors: [], suites: [{ title: 'pages', specs: [item, second] }] };
	const ordered = [...keys, ['next', 'hosted', 'pages.spec.ts', 42, 1, 'another prayer']];
	verify(ordered, observed);
	expect(() => verify(ordered.toReversed(), observed)).toThrow();
});

function cases(project: string, name: string, count = 1) {
	return Array.from({ length: count }, (_, n) => ({
		project,
		name,
		key: [project + '/' + name + '/' + n, project, name + '.spec.ts', n + 1, 1, 'case ' + n]
	}));
}

const examples = [
	...['hosted', 'offline', 'reader-firefox', 'reader-webkit'].flatMap((project) =>
		Array.from({ length: 10 }, (_, n) => cases(project, 'file-' + n)).flat()
	),
	...cases('static-host', 'static-host'),
	...cases('hosted-sweep', 'typography')
];

it('keeps new files and every project exactly once across eighteen nonempty groups', () => {
	const jobs = fullJobs(examples, {});
	expect(Object.keys(jobs)).toHaveLength(18);
	const counts: Record<string, number> = {};
	for (const { project } of Object.values(jobs)) counts[project] = (counts[project] ?? 0) + 1;
	expect(counts).toEqual({
		hosted: 4,
		offline: 8,
		'reader-firefox': 2,
		'reader-webkit': 2,
		'static-host': 1,
		'hosted-sweep': 1
	});
	expect(fullJobs(examples, {})).toEqual(jobs);
	const actual = Object.values(jobs).flatMap(({ project, keys }) => {
		expect(keys.length).toBeGreaterThan(0);
		expect(keys.every((key) => key[1] === project)).toBe(true);
		return keys.map((key) => key[0]);
	});
	expect(actual.sort()).toEqual(examples.map(({ key }) => key[0]).sort());
	expect(() => fullJobs(examples.slice(0, -1), {})).toThrow();
	expect(() => fullJobs([...examples, ...cases('unknown', 'extra')], {})).toThrow();
});

it('spreads expensive independent cases while keeping other files together', () => {
	const rows = [
		...examples,
		...cases('offline', 'enim-order', 16),
		...cases('offline', 'stateful', 16)
	];
	const plan = fullJobs(rows, { offline: { 'enim-order': 80_000, stateful: 80_000 } });
	const sizes = (name: string) =>
		Object.values(plan)
			.map(({ keys }) => keys.filter((key) => key[2] === name + '.spec.ts').length)
			.filter(Boolean);
	expect(sizes('enim-order')).toEqual(Array(8).fill(2));
	expect(sizes('stateful')).toEqual([16]);
});

it('uses durations rather than counts to separate heavy files', () => {
	const plan = fullJobs(examples, { 'reader-firefox': { 'file-6': 90_000, 'file-8': 80_000 } });
	for (const job of Object.values(plan).filter((job) => job.project === 'reader-firefox')) {
		expect(job.keys.filter((key) => /file-[68]/.test(String(key[2])))).toHaveLength(1);
	}
	expect(() => fullJobs(examples, { offline: { 'file-1': 0 } })).toThrow('Invalid timing');
});

const ordinary = examples.filter((row) => row.project !== 'hosted-sweep');

it('keeps every sensitive path and promotes unknown, expensive and explicitly full runs', () => {
	for (const file of [
		'.github/workflows/ci.yml',
		'package.json',
		'package-lock.json',
		'.nvmrc',
		'svelte.config.js',
		'tsconfig.json',
		'playwright.config.ts',
		'scripts/new.mjs',
		'offline/index.html',
		'src/service-worker.ts',
		'src/lib/loaders.test.ts',
		'tests/fixtures.ts',
		'tests/interlinear-geometry.ts',
		'tests/shared-gloss.ts',
		'new/code'
	])
		expect(requiresFull(file), file).toBe(true);
	const files = ['README.md', 'src/routes/+page.svelte', 'tests/pages.spec.ts'];
	const subset = examples.slice(0, 3);
	const rows = examples.slice(0, 4);
	expect(chooseScope(rows, subset, files, false, {})).toBe('cost');
	expect(chooseScope(rows, subset, files, false, { hosted: { 'file-3': 60_000 } })).toBe('commit');
	expect(chooseScope(rows, subset, [...files, 'scripts/reader-checks.mjs'])).toBe('shared');
	expect(chooseScope(rows, subset, [], true)).toBe('requested');
});

it('scales small selections by project duration, with caps and no lost cases', () => {
	expect(Object.keys(schedule(ordinary, false, {}))).toHaveLength(5);
	const added = [...ordinary, ...cases('offline', 'new', 60)];
	const jobs = schedule(added, false, {});
	expect(Object.values(jobs).filter((j) => j.project === 'offline')).toHaveLength(2);
	const many = schedule(added, false, {
		offline: { new: 100_000 },
		hosted: { 'file-2': 200_000, 'file-6': 260_000 }
	});
	const all = Object.values(many);
	expect(all.filter((j) => j.project === 'offline')).toHaveLength(8);
	expect(all.filter((j) => j.project === 'hosted')).toHaveLength(2);
	expect(all.filter((j) => j.keys.some((key) => key[2] === 'new.spec.ts'))).toHaveLength(1);
	expect(all.flatMap((j) => j.keys.map((k) => k[0])).sort()).toEqual(
		added.map((r) => r.key[0]).sort()
	);
	expect(() => schedule(examples, false, {})).toThrow();
	expect(() =>
		schedule(
			ordinary.filter((r) => r.project !== 'static-host'),
			false,
			{}
		)
	).toThrow();
});

const revision = 'revision';
const first = { ...report, config: { metadata: { revision } } };
const second = structuredClone(first);
second.suites[0].specs[0].id = 'another';
second.suites[0].specs[0].title = 'another case';
const selected = inventory(first);
const rows = [...selected, ...inventory(second)];
const partial = { revision, full: false, jobs: { one: { project: 'hosted', keys } } };
const complete = {
	revision,
	full: true,
	jobs: { ...partial.jobs, two: { project: 'hosted', keys: [rows[1].key] } }
};
const reports = { one: first, two: second };

it('requires the complete selection inside a full run and refuses mismatched reports', () => {
	expect(verifyReports(partial, { one: first }, rows, selected, revision, false)).toBe(1);
	expect(verifyReports(complete, reports, rows, selected, revision, true)).toBe(2);
	expect(() => verifyReports(partial, reports, rows, selected, revision, false)).toThrow('reports');
	expect(() => verifyReports(complete, { one: first }, rows, selected, revision, true)).toThrow(
		'reports'
	);
	expect(() => verifyReports(complete, reports, rows, selected, 'old', true)).toThrow(
		'plan revision'
	);
	expect(() => verifyReports(complete, reports, rows, selected, revision, false)).toThrow(
		'coverage'
	);
	const stale = { ...first, config: { metadata: { revision: 'old' } } };
	expect(() =>
		verifyReports(complete, { ...reports, one: stale }, rows, selected, revision, true)
	).toThrow('report revision');
	const skipped = structuredClone(first);
	skipped.suites[0].specs[0].tests[0].results[0].status = 'skipped';
	expect(() =>
		verifyReports(complete, { ...reports, one: skipped }, rows, selected, revision, true)
	).toThrow();
	expect(() =>
		verifyReports(complete, { one: second, two: first }, rows, selected, revision, true)
	).toThrow('Unexpected cases');
});

it('rejects duplicate or omitted cases even when the reports agree with a broken plan', () => {
	const duplicate = { ...complete, jobs: { ...partial.jobs, two: partial.jobs.one } };
	expect(() =>
		verifyReports(duplicate, { one: first, two: first }, rows, selected, revision, true)
	).toThrow('duplicate');
	const lost = { ...partial, full: true };
	expect(() => verifyReports(lost, { one: first }, rows, selected, revision, true)).toThrow(
		'combined coverage'
	);
	expect(() => verifyReports(lost, { one: first }, selected, rows, revision, true)).toThrow(
		'commit coverage'
	);
});
