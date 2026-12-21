import { expect, it } from 'vitest';
import { expand, inventory, verify } from './reader-checks.mjs';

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
