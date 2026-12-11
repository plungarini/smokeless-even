import { describe, expect, it } from 'vitest';
import type { AppState } from '../../src/app/store';
import { WIDGET_KEYS, createWidgetMirror } from '../../src/app/widget-mirror';

const state = (over: Partial<AppState> = {}): AppState =>
	({
		phase: 'ready',
		canonicalUid: 'a',
		today: '2026-12-11',
		todayCount: 9,
		todayCountLoaded: true,
		recentCountsLoaded: true,
		todayEntries: [],
		lastSmokeAt: new Date(2026, 11, 11, 12, 18),
		dailyStats: { '2026-12-05': 4, '2026-12-10': 11, '2026-12-11': 8 },
		userDocument: {
			createdAt: new Date(2026, 0, 1),
			longestEverCessation: 187_200,
			todayMaxCessation: { value: 11_520, lastUpdated: new Date(2026, 11, 11, 9) },
		},
		...over,
	}) as AppState;

function mirror() {
	const storage = new Map<string, string>();
	const writes: string[] = [];
	const run = createWidgetMirror(
		async (key, value) => {
			writes.push(key);
			storage.set(key, value);
		},
		() => 60,
	);
	return { run, storage, writes };
}

describe('widget mirror', () => {
	it('writes nothing until the data has loaded', () => {
		const { run, writes } = mirror();
		run(state({ phase: 'booting' }));
		run(state({ todayCountLoaded: false }));
		run(state({ recentCountsLoaded: false }));
		run(state({ phase: 'blocked' }));
		expect(writes).toEqual([]);
	});

	it('writes the keys the manifest reads, with today taken from the live count', () => {
		const { run, storage } = mirror();
		run(state());
		expect([...storage.keys()]).toEqual([...WIDGET_KEYS]);
		expect(storage.get('smk.week')).toBe('4,0,0,0,0,11,9');
		expect(storage.get('smk.last')).toBe(String(new Date(2026, 11, 11, 12, 18).getTime()));
		expect(storage.get('smk.todayMax')).toBe('11520');
		expect(storage.get('smk.tz')).toBe('60');
	});

	it('writes only what changed', () => {
		const { run, writes } = mirror();
		run(state());
		writes.length = 0;
		run(state({ todayCount: 10 }));
		expect(writes).toEqual(['smk.count', 'smk.week']);
	});

	it('reports real zeros after delete-all', () => {
		const { run, storage } = mirror();
		run(state());
		run(state({ todayCount: 0, lastSmokeAt: null, dailyStats: {}, userDocument: null }));
		expect(storage.get('smk.count')).toBe('0');
		expect(storage.get('smk.last')).toBe('none');
		expect(storage.get('smk.ever')).toBe('0');
		expect(storage.get('smk.week')).toBe('0,0,0,0,0,0,0');
	});

	it.each([
		['sign-out', state({ phase: 'onboarding', canonicalUid: null })],
		['an account switch', state({ canonicalUid: 'b' })],
		['a reboot', state({ phase: 'booting', canonicalUid: null })],
	])('empties the keys on %s', (_name, next) => {
		const { run, storage } = mirror();
		run(state());
		run(next);
		expect([...storage.values()].every((value) => value === '')).toBe(true);
	});
});
