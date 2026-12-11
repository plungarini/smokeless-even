import { describe, expect, it } from 'vitest';
import { selectHudStatsSummaries, selectWeightedAverage } from '../../src/app/selectors';
import type { AppState } from '../../src/app/store';

const state = (over: Partial<AppState>): AppState =>
	({
		dailyStats: {},
		monthlyStats: {},
		statsPeriodEntries: [],
		todayEntries: [],
		userDocument: null,
		recentCountsLoaded: false,
		snapshotAverage: null,
		today: '2026-12-10',
		...over,
	}) as AppState;

describe('memoized selectors', () => {
	it('recompute the usual when the daily counts arrive', () => {
		expect(selectWeightedAverage(state({}))).toBe(0);
		expect(selectWeightedAverage(state({ dailyStats: { '2026-12-09': 12 } }))).toBeCloseTo(12);
	});

	it('show the cached usual until the recent counts have loaded', () => {
		expect(selectWeightedAverage(state({ snapshotAverage: 11 }))).toBe(11);
		const loaded = state({ snapshotAverage: 11, recentCountsLoaded: true, dailyStats: { '2026-12-09': 4 } });
		expect(selectWeightedAverage(loaded)).toBeCloseTo(4);
	});

	it('recompute the stats when the counts change', () => {
		expect(selectHudStatsSummaries(state({ dailyStats: {} })).week.totalSmoked).toBe(0);
		expect(selectHudStatsSummaries(state({ dailyStats: { '2026-12-09': 7 } })).week.totalSmoked).toBe(7);
	});

	it('return the same result while the data is the same', () => {
		const same = state({ dailyStats: { '2026-12-09': 7 } });
		expect(selectHudStatsSummaries(same)).toBe(selectHudStatsSummaries({ ...same }));
	});
});
