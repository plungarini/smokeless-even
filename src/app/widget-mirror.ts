import { toDayKey, parseDayKey, addDays } from '../lib/time';
import { bridgeStorageSet } from '../services/bridge-storage';
import { selectLastSmokeAt, selectWeightedAverage } from './selectors';
import { appStore, type AppState } from './store';

/** The widget request reads these keys (public/widget/manifest.json). */
export const WIDGET_KEYS = [
	'smk.tz',
	'smk.day',
	'smk.count',
	'smk.last',
	'smk.avg',
	'smk.todayMax',
	'smk.ever',
	'smk.week',
] as const;

type WidgetKey = (typeof WIDGET_KEYS)[number];
type Write = (key: string, value: string) => Promise<void>;

function widgetValues(state: AppState, offsetMinutes: number): Record<WidgetKey, string> {
	const today = parseDayKey(state.today);
	const stored = state.userDocument?.todayMaxCessation;
	const week = Array.from({ length: 6 }, (_, i) => state.dailyStats[toDayKey(addDays(today, i - 6))] ?? 0);
	return {
		'smk.tz': String(offsetMinutes),
		'smk.day': state.today,
		'smk.count': String(state.todayCount),
		'smk.last': String(selectLastSmokeAt(state)?.getTime() ?? 'none'),
		'smk.avg': String(Math.round(selectWeightedAverage(state) * 100) / 100),
		'smk.todayMax': String(stored?.lastUpdated && toDayKey(stored.lastUpdated) === state.today ? stored.value : 0),
		'smk.ever': String(state.userDocument?.longestEverCessation ?? 0),
		'smk.week': [...week, state.todayCount].join(','),
	};
}

/**
 * Keeps the widget's keys in step with the app. Writes nothing until the data has loaded, only writes
 * changed values, and empties the keys when the account they belong to goes away.
 */
export function createWidgetMirror(write: Write, offsetMinutes: () => number): (state: AppState) => void {
	const written = new Map<string, string>();
	let owner: string | null = null;

	const store = (key: WidgetKey, value: string) => {
		if (written.get(key) === value) return;
		written.set(key, value);
		void write(key, value).catch((error) => {
			written.delete(key);
			console.warn('[Smokeless] widget mirror write failed', error);
		});
	};

	return (state) => {
		const accountGone = state.phase === 'onboarding' || (owner !== null && state.canonicalUid !== owner);
		if (accountGone) {
			owner = null;
			for (const key of WIDGET_KEYS) store(key, '');
			return;
		}
		const loaded = state.todayCountLoaded && state.recentCountsLoaded;
		if (state.phase !== 'ready' || !state.canonicalUid || !loaded) return;
		owner = state.canonicalUid;
		const values = widgetValues(state, offsetMinutes());
		for (const key of WIDGET_KEYS) store(key, values[key]);
	};
}

let started = false;

export function startWidgetMirror(): void {
	if (started) return;
	started = true;
	const mirror = createWidgetMirror(bridgeStorageSet, () => -new Date().getTimezoneOffset());
	appStore.subscribe(() => mirror(appStore.getState()));
	mirror(appStore.getState());
}
