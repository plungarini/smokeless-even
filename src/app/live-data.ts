/**
 * What a live update changes in the state. Everything the recent logs cover is rebuilt from them, so
 * a change made on another device reaches home, stats and history alike. Pure.
 */

import type { SmokeLogEntry, UserDocument } from '../domain/types';
import { getSelectedPeriodRange } from '../features/smokeless/lib/stats-series';
import { parseDayKey, parseMonthKey, toDayKey, toMonthKey } from '../lib/time';
import type { AppState } from './store';

function countBy(entries: SmokeLogEntry[], key: (date: Date) => string): Record<string, number> {
	const counts: Record<string, number> = {};
	for (const entry of entries) counts[key(entry.timestamp)] = (counts[key(entry.timestamp)] ?? 0) + 1;
	return counts;
}

/** Replaces the keys the window covers and keeps the older ones. */
function mergeCounts(old: Record<string, number>, fresh: Record<string, number>, covered: (key: string) => boolean) {
	return { ...Object.fromEntries(Object.entries(old).filter(([key]) => !covered(key))), ...fresh };
}

/** The history screens, where they show days inside the window. */
function historyPatch(state: AppState, entries: SmokeLogEntry[], since: Date): Partial<AppState> {
	if (state.tab !== 'history') return {};
	const patch: Partial<AppState> = {};
	const day = state.selectedHistoryDay;
	if (day && !state.historyLoading && parseDayKey(day) >= since) {
		patch.historyDayEntries = entries.filter((entry) => toDayKey(entry.timestamp) === day).reverse();
	}
	if (state.historyMonth >= since) {
		const month = toMonthKey(state.historyMonth);
		patch.monthDayKeys = Object.keys(countBy(entries, toDayKey)).filter((key) => key.startsWith(month));
	}
	return patch;
}

/** The stats data, once it has been fetched. */
function statsPatch(state: AppState, entries: SmokeLogEntry[], since: Date): Partial<AppState> {
	const patch: Partial<AppState> = {};
	if (Object.keys(state.monthlyStats).length > 0) {
		const whole = (month: string) => parseMonthKey(month) >= since;
		const fresh = Object.entries(countBy(entries, toMonthKey)).filter(([month]) => whole(month));
		patch.monthlyStats = mergeCounts(state.monthlyStats, Object.fromEntries(fresh), whole);
	}
	if (state.statsPeriodEntries.length > 0) {
		const { start } = getSelectedPeriodRange(state.statsPeriod, new Date());
		patch.statsPeriodEntries = [
			...state.statsPeriodEntries.filter((entry) => entry.timestamp < since && entry.timestamp >= start),
			...entries.filter((entry) => entry.timestamp >= start),
		];
	}
	return patch;
}

export function logsPatch(state: AppState, entries: SmokeLogEntry[], since: Date): Partial<AppState> {
	const today = toDayKey(new Date());
	const todayEntries = entries.filter((entry) => toDayKey(entry.timestamp) === today);
	const covered = (day: string) => parseDayKey(day) >= since;
	return {
		today,
		todayEntries,
		todayCount: todayEntries.length,
		todayCountLoaded: true,
		recentCountsLoaded: true,
		dailyStats: mergeCounts(state.dailyStats, countBy(entries, toDayKey), covered),
		...historyPatch(state, entries, since),
		...statsPatch(state, entries, since),
	};
}

export function latestPatch(latest: SmokeLogEntry | null): Partial<AppState> {
	const lastSmokeAt = latest?.timestamp ?? null;
	// No log left at all (everything was deleted elsewhere): nothing older survives either.
	if (!lastSmokeAt) return { lastSmokeAt, dailyStats: {}, monthlyStats: {}, statsPeriodEntries: [], monthDayKeys: [] };
	return { lastSmokeAt };
}

export function documentPatch(state: AppState, document: UserDocument | null): Partial<AppState> {
	if (document) return { userDocument: document };
	if (!state.userDocument) return {};
	// Deleted on another device: keep who the user is, drop the bests.
	return { userDocument: { ...state.userDocument, longestEverCessation: 0, todayMaxCessation: null } };
}
