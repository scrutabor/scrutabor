import { expect, it } from 'vitest';
import { expand, fullJobs, inventory, verify } from './reader-checks.mjs';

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
