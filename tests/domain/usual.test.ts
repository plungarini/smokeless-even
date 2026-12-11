import { describe, expect, it } from 'vitest';
import { computeWeightedDailyAverage } from '../../src/domain/calculations';

const now = new Date(2026, 11, 11, 12);

describe('usual daily average', () => {
	it('counts every day that has logs, however recent the account looks', () => {
		const stats = { '2026-12-01': 10, '2026-12-10': 10, '2026-12-11': 3 };
		expect(computeWeightedDailyAverage(stats, now)).toBeCloseTo(10);
	});

	it('leaves out today and days without a smoke', () => {
		expect(computeWeightedDailyAverage({ '2026-12-09': 0, '2026-12-11': 3 }, now)).toBe(0);
	});
});
