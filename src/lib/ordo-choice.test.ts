import { describe, expect, it } from 'vitest';
import { massesOn, nextMass, resolveOrdoChoice, writeOrdoChoice } from './ordo-choice';
import { DATE_MAX, DATE_MIN } from './kalendarium';

describe('a dated Ordo occurrence', () => {
	it.each([
		['2026-12-20', '2026-12-20', 'dominica-iv-adventus'],
		['2026-12-21', '2026-12-21', 'sancti-thomae-apostoli'],
		['2026-12-22', '2026-12-24', 'vigilia-nativitatis'],
		['2026-12-24', '2026-12-24', 'vigilia-nativitatis'],
		['2026-12-25', '2026-12-25', 'nativitas-domini-in-die'],
		['2026-12-31', '2027-01-01', 'in-octava-nativitatis']
	])('offers the first available Mass on or after %s', (today, date, mass) => {
		expect(nextMass(today)).toEqual({ date, mass });
	});

	it('does not wrap to a past Mass or extrapolate beyond the calendar', () => {
		for (const date of [DATE_MAX, '1970-01-01', '2200-01-01', '2026-02-31']) {
			expect(nextMass(date)).toBeNull();
		}
	});

	it('resolves a date without requiring a feast name', () => {
		expect(resolveOrdoChoice('2026-12-13')).toEqual({
			date: '2026-12-13',
			mass: 'dominica-iii-adventus'
		});
	});

	it.each(['2026-08-19', '1970-01-01', '2200-01-01'])(
		'keeps an unsupported date %s without substituting another Mass',
		(date) => {
			expect(resolveOrdoChoice(date)).toEqual({ date, mass: null });
			expect(massesOn(date)).toEqual([]);
		}
	);

	it.each(['', 'dominica-i-adventus', '2026-02-30', '2026-13-01', '2026-2-01'])(
		'rejects a non-date %s',
		(date) => {
			expect(resolveOrdoChoice(date)).toBeNull();
		}
	);

	it.each([DATE_MIN, DATE_MAX, '2028-02-29'])('accepts a real date %s', (date) => {
		expect(resolveOrdoChoice(date)?.date).toBe(date);
	});

	it('keeps Christmas Mass variants on December 25', () => {
		expect(massesOn('2026-12-25').map((day) => day.id)).toEqual([
			'nativitas-domini-in-nocte',
			'nativitas-domini-in-aurora',
			'nativitas-domini-in-die'
		]);
		expect(resolveOrdoChoice('2026-12-25')?.mass).toBe('nativitas-domini-in-die');
		expect(resolveOrdoChoice('2026-12-25', 'nativitas-domini-in-nocte')).toEqual({
			date: '2026-12-25',
			mass: 'nativitas-domini-in-nocte'
		});
	});

	it.each([
		['2026-02-08', '2026-02-09'],
		['2027-01-31', '2027-02-01']
	])('keeps Sexagesima on its actual Sunday %s, not the following feria', (sunday, feria) => {
		const mass = 'dominica-in-sexagesima';
		expect(massesOn(sunday).map((day) => day.id)).toEqual([mass]);
		expect(resolveOrdoChoice(sunday)).toEqual({ date: sunday, mass });
		expect(resolveOrdoChoice(sunday, mass)).toEqual({ date: sunday, mass });
		expect(massesOn(feria)).toEqual([]);
		expect(resolveOrdoChoice(feria)).toEqual({ date: feria, mass: null });
		expect(resolveOrdoChoice(feria, mass)).toBeNull();
	});

	it('allows only the Masses of the actual occurrence, including transferred All Souls', () => {
		expect(massesOn('2026-11-02')).toHaveLength(3);
		expect(massesOn('2031-11-03')).toHaveLength(3);
		expect(massesOn('2031-11-02').some((day) => day.id.startsWith('commemoratio-omnium'))).toBe(
			false
		);
		expect(massesOn('2026-12-13')).toHaveLength(1);
		expect(resolveOrdoChoice('2026-12-13', 'nativitas-domini-in-nocte')).toBeNull();
		expect(resolveOrdoChoice('2026-08-19', 'dominica-xii-post-pentecosten')).toBeNull();
	});

	it.each([
		['2028-01-30', 'iv', false],
		['2029-11-04', 'iv', true],
		['2028-02-06', 'v', false],
		['2026-11-08', 'v', true],
		['2038-02-14', 'vi', false],
		['2026-11-15', 'vi', true]
	] as const)('uses only the proper Epiphany occurrence on %s', (date, roman, resumed) => {
		const ordinary = `dominica-${roman}-post-epiphaniam`;
		const transferred = `dominica-${roman}-quae-superfuit-post-epiphaniam`;
		const mass = resumed ? transferred : ordinary;
		const wrong = resumed ? ordinary : transferred;
		expect(massesOn(date).map((day) => day.id)).toEqual([mass]);
		expect(resolveOrdoChoice(date)).toEqual({ date, mass });
		expect(resolveOrdoChoice(date, mass)).toEqual({ date, mass });
		expect(resolveOrdoChoice(date, wrong)).toBeNull();
		const url = new URL('https://example.test/app/en/ordo/catechumenorum?w=w001#introitus');
		writeOrdoChoice(url, { date, mass });
		expect(url.searchParams.get('missa')).toBeNull();
		expect(url.searchParams.get('w')).toBe('w001');
		expect(url.hash).toBe('#introitus');
		expect(resolveOrdoChoice(url.searchParams.get('dies')!)).toEqual({ date, mass });
	});

	it.each([
		['2026-12-25', 'nativitas-domini-in-nocte', 'nativitas-domini-in-nocte'],
		['2026-12-25', 'nativitas-domini-in-die', null],
		['2026-12-25', null, 'none'],
		['2026-08-19', null, 'none']
	])('round-trips %s / %s without losing independent URL selections', (date, mass, parameter) => {
		const url = new URL('https://example.test/app/pl/ordo?missa=old&w=w012#verse');
		writeOrdoChoice(url, { date: date!, mass });
		expect(url.searchParams.get('dies')).toBe(date);
		expect(url.searchParams.get('missa')).toBe(parameter);
		expect(url.searchParams.get('w')).toBe('w012');
		expect(url.hash).toBe('#verse');
		expect(resolveOrdoChoice(url.searchParams.get('dies')!, url.searchParams.get('missa'))).toEqual(
			{ date, mass }
		);
	});
});
