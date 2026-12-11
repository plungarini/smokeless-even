import type { SmokeLogEntry } from '../../src/domain/types';
import { buildHistoryContents } from '../../src/glasses/screens/history/history-hud';
import { HISTORY_LAYOUT } from '../../src/glasses/screens/history/history-layout';
import { buildConfirmContents } from '../../src/glasses/screens/home/confirm-hud';
import { CONFIRM_LAYOUT } from '../../src/glasses/screens/home/confirm-layout';
import { buildHomeContents, type HomeInput } from '../../src/glasses/screens/home/home-hud';
import { HOME_LAYOUT } from '../../src/glasses/screens/home/home-layout';
import { buildStatsContents, type StatsInput } from '../../src/glasses/screens/stats/stats-hud';
import { STATS_LAYOUT } from '../../src/glasses/screens/stats/stats-layout';
import { buildStatusRenderState } from '../../src/glasses/screens/status';
import type { HudRenderState } from '../../src/glasses/types';

export const NOW = new Date(2026, 11, 10, 14, 32, 5);

export const entriesAt = (...hours: number[]): SmokeLogEntry[] =>
	hours.map((hour, i) => ({
		id: `e${i}`,
		timestamp: new Date(2026, 11, 10, Math.floor(hour), Math.round((hour % 1) * 60)),
		intervalSincePrevious: null,
	}));

export const home = (over: Partial<HomeInput> = {}): HudRenderState => ({
	layout: HOME_LAYOUT,
	...buildHomeContents({
		now: NOW,
		todayCount: 9,
		lastSmokeAt: new Date(2026, 11, 10, 12, 18),
		average: 12,
		cessation: { todaySeconds: 11_520, everSeconds: 187_200 },
		mode: 'idle',
		message: null,
		...over,
	}),
});

export const confirm = (choice: 'no' | 'yes' = 'no', now = NOW): HudRenderState => ({
	...buildConfirmContents(home({ now }), choice),
	layout: CONFIRM_LAYOUT,
});

export const stats = (over: Partial<StatsInput> = {}): HudRenderState => ({
	layout: STATS_LAYOUT,
	...buildStatsContents({
		period: 'week',
		totalSmoked: 62,
		perDay: 12.4,
		intervalMinutes: 72,
		series: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((label, i) => ({ label, count: i * 3, current: i === 3 })),
		...over,
	}),
});

export const history = (dayKey = '2026-12-10', entries = entriesAt(8.25, 9.5, 12.3, 21.9)): HudRenderState => ({
	layout: HISTORY_LAYOUT,
	...buildHistoryContents({ now: NOW, dayKey, entries }),
});

/** Every screen with its widest realistic content. */
export const SCREENS: Array<[string, HudRenderState]> = [
	['home', home()],
	['home, never logged', home({ todayCount: 0, lastSmokeAt: null, average: 0, cessation: { todaySeconds: 0, everSeconds: 0 } })],
	[
		'home, extreme',
		home({
			now: new Date(2026, 8, 30, 23, 59, 59),
			todayCount: 999,
			lastSmokeAt: new Date(2025, 0, 1),
			average: 999,
			cessation: { todaySeconds: 86_400 * 999, everSeconds: 86_400 * 999 },
		}),
	],
	['home, long error', home({ mode: 'error', message: 'Smokeless is still syncing your account. '.repeat(4) })],
	['confirm no', confirm('no')],
	['confirm yes, widest date', confirm('yes', new Date(2026, 8, 30, 23, 59))],
	['stats', stats()],
	['stats, extreme', stats({ period: 'month', totalSmoked: 99_999, perDay: 9999, intervalMinutes: 999_999 })],
	['stats, no gap', stats({ intervalMinutes: null })],
	['history', history()],
	['history, empty past day', history('2025-09-30', [])],
	['status booting', buildStatusRenderState('booting', null)],
	['status onboarding', buildStatusRenderState('onboarding', null)],
	['status blocked', buildStatusRenderState('blocked', 'Missing Firebase config: VITE_FIREBASE_API_KEY, VITE_FIREBASE_APP_ID')],
];
