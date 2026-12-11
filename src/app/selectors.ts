import { computeWeightedDailyAverage, computeWeightedDailyAverageForPeriod, computeWeightedIntervalForPeriod } from '../domain/calculations';
import type {
	HudHistoryDaySummary,
	HudSnapshot,
	HudStatsPeriod,
	HudStatsSummary,
} from '../domain/types';
import {
	buildStatsSeries,
	formatStatsIntervalLabel,
	getPeriodComparisonLabel,
	getSelectedPeriodTotal,
} from '../features/smokeless/lib/stats-series';
import type { AppState } from './store';

/**
 * Tiny single-argument memoizer.
 * Re-runs `fn` only when one of the values listed by `keyFn(state)` changes identity.
 * The store replaces objects when it mutates them, so identity is enough.
 */
export function memoize<T, R>(keyFn: (input: T) => unknown[], fn: (input: T) => R): (input: T) => R {
	let lastKey: unknown[] | null = null;
	let lastResult: R;
	return (input) => {
		const key = keyFn(input);
		if (lastKey && key.every((value, index) => Object.is(value, lastKey![index]))) return lastResult;
		lastKey = key;
		lastResult = fn(input);
		return lastResult;
	};
}

/** The weighted daily average; the cached one stands in until the recent counts have loaded. */
export const selectWeightedAverage = memoize<AppState, number>(
	(s) => [s.dailyStats, s.recentCountsLoaded, s.snapshotAverage, s.today],
	(s) =>
		!s.recentCountsLoaded && s.snapshotAverage !== null
			? s.snapshotAverage
			: computeWeightedDailyAverage(s.dailyStats, parseDayKey(s.today)),
);

const buildHudSummary = (
	period: HudStatsPeriod,
	state: AppState,
	globalWeightedAverage: number,
	referenceNow: Date,
): HudStatsSummary => {
	const series = buildStatsSeries(period, state.dailyStats, state.monthlyStats, referenceNow);
	const totalSmoked = getSelectedPeriodTotal(period, state.dailyStats, state.monthlyStats, referenceNow);

	// Use statsPeriodEntries if available (fetched on-demand), fall back to todayEntries.
	const periodEntries =
		state.statsPeriodEntries.length > 0
			? state.statsPeriodEntries
			: state.todayEntries;

	// Period-aware weighted daily average — only counts days WITHIN the
	// selected period that have data, with exponential decay weighting.
	const periodStart = series[0]?.start;
	const periodWeightedAverage = periodStart
		? computeWeightedDailyAverageForPeriod(state.dailyStats, periodStart, referenceNow)
		: globalWeightedAverage;

	const intervalMinutes = computeWeightedIntervalForPeriod(periodEntries, referenceNow);

	return {
		period,
		totalSmoked,
		comparisonLabel: getPeriodComparisonLabel(period, totalSmoked, globalWeightedAverage, referenceNow),
		weightedAverage: periodWeightedAverage,
		averageIntervalLabel: formatStatsIntervalLabel(intervalMinutes, { padHours: true }),
		averageIntervalMinutes: intervalMinutes,
		series,
	};
};

export const selectHudStatsSummaries = memoize<AppState, Record<HudStatsPeriod, HudStatsSummary>>(
	(s) => [
		s.dailyStats,
		s.monthlyStats,
		s.statsPeriodEntries,
		s.todayEntries,
		s.today,
		s.snapshotAverage,
		s.recentCountsLoaded,
	],
	(s) => {
		const referenceNow = parseDayKey(s.today);
		const weightedAverage = selectWeightedAverage(s);
		return {
			week: buildHudSummary('week', s, weightedAverage, referenceNow),
			month: buildHudSummary('month', s, weightedAverage, referenceNow),
			year: buildHudSummary('year', s, weightedAverage, referenceNow),
		};
	},
);

/** Last smoke time. Falls back to the most recent today entry when lastSmokeAt is null. */
export function selectLastSmokeAt(state: AppState): Date | null {
	return state.lastSmokeAt ?? state.todayEntries[state.todayEntries.length - 1]?.timestamp ?? null;
}

/** The HudSnapshot the glasses views consume. */
export const selectHudSnapshot = memoize<AppState, HudSnapshot>(
	(s) => [
		s.phase,
		s.statusMessage,
		s.todayCount,
		selectLastSmokeAt(s)?.getTime(),
		s.dailyStats,
		s.monthlyStats,
		s.statsPeriodEntries,
		s.todayEntries,
		s.snapshotAverage,
		s.recentCountsLoaded,
		s.selectedHistoryDay,
		s.historyDayEntries,
		s.historyLoading,
		s.hudPendingAction,
		s.today,
	],
	(s) => {
		const selectedDay: HudHistoryDaySummary | null = s.selectedHistoryDay
			? {
					dayKey: s.selectedHistoryDay,
					date: parseDayKey(s.selectedHistoryDay),
					count: s.historyDayEntries.length,
					entries: s.historyDayEntries,
				}
			: null;
		return {
			phase: s.phase,
			statusMessage: s.statusMessage,
			home: {
				todayCount: s.todayCount,
				lastSmokeAt: selectLastSmokeAt(s),
				dailyTarget: null,
				weightedAverage: selectWeightedAverage(s),
			},
			stats: selectHudStatsSummaries(s),
			history: {
				days: selectedDay ? [selectedDay] : [],
				hasMore: false,
				loading: s.historyLoading,
			},
			pendingAction: s.hudPendingAction,
		};
	},
);

/** The currently-selected history day, or null if the selection has no entries. */
export function selectActiveHistoryDay(state: AppState): HudHistoryDaySummary | null {
	if (!state.selectedHistoryDay) return null;
	if (state.historyDayEntries.length === 0) return null;
	return {
		dayKey: state.selectedHistoryDay,
		date: parseDayKey(state.selectedHistoryDay),
		count: state.historyDayEntries.length,
		entries: state.historyDayEntries,
	};
}

// ── helpers ──────────────────────────────────────────────────────────

function parseDayKey(dayKey: string): Date {
	return new Date(`${dayKey}T00:00:00`);
}
