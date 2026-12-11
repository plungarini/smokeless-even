import { describe, expect, it } from 'vitest';
import { cachedHomeFor, parseSnapshot, SNAPSHOT_KEY, type HomeSnapshot } from '../../src/app/snapshot';
import { createSnapshotMirror } from '../../src/app/snapshot-mirror';
import type { AppState } from '../../src/app/store';

const TODAY = '2026-12-11';
const last = new Date(2026, 11, 11, 12, 18);
const session = { firebaseUid: 'fb', sessionToken: 't', expiresAt: '2999-01-01T00:00:00Z' };

const snapshot = (over: Partial<HomeSnapshot> = {}): HomeSnapshot => ({
	version: 1,
	mode: 'local',
	evenUid: '42',
	uid: '42',
	day: TODAY,
	todayCount: 9,
	lastSmokeAt: last.getTime(),
	longestEver: 187_200,
	todayMax: { value: 11_520, at: last.getTime() },
	average: 11.5,
	...over,
});

describe('cached home', () => {
	it('gives the account its own numbers', () => {
		const cached = cachedHomeFor(snapshot(), 'local', '42', null, TODAY)!;
		expect(cached).toMatchObject({ todayCount: 9, lastSmokeAt: last, snapshotAverage: 11.5 });
		expect(cached.userDocument).toMatchObject({ longestEverCessation: 187_200 });
	});

	it('counts zero on a new day', () => {
		expect(cachedHomeFor(snapshot(), 'local', '42', null, '2026-12-12')!.todayCount).toBe(0);
	});

	it.each([
		['another Even account', snapshot(), 'local', '43', null],
		['the other mode', snapshot(), 'google', '42', session],
		['another Google account', snapshot({ mode: 'google', uid: 'other' }), 'google', '42', session],
		['no Google session', snapshot({ mode: 'google', uid: 'fb' }), 'google', '42', null],
		['an expired session', snapshot({ mode: 'google', uid: 'fb' }), 'google', '42', { ...session, expiresAt: '2000-01-01' }],
	] as const)('shows nothing for %s', (_name, stored, mode, evenUid, googleSession) => {
		expect(cachedHomeFor(stored, mode, evenUid, googleSession, TODAY)).toBeNull();
	});

	it('shows the Google account named by the session', () => {
		expect(cachedHomeFor(snapshot({ mode: 'google', uid: 'fb' }), 'google', '42', session, TODAY)).not.toBeNull();
	});

	it.each([null, '', 'nonsense', '{"version":2}'])('ignores a stored %s', (raw) => {
		expect(parseSnapshot(raw)).toBeNull();
	});
});

const ready = (over: Partial<AppState> = {}): AppState =>
	({
		phase: 'ready',
		authMode: 'local',
		evenUser: { uid: '42' },
		canonicalUid: '42',
		today: TODAY,
		todayCount: 9,
		todayCountLoaded: true,
		recentCountsLoaded: true,
		snapshotAverage: null,
		todayEntries: [],
		lastSmokeAt: last,
		dailyStats: { '2026-12-10': 11 },
		userDocument: { longestEverCessation: 187_200, todayMaxCessation: { value: 11_520, lastUpdated: last } },
		...over,
	}) as AppState;

function mirror() {
	const writes: string[] = [];
	const run = createSnapshotMirror(async (key, value) => {
		expect(key).toBe(SNAPSHOT_KEY);
		writes.push(value);
	});
	return { run, writes, stored: () => parseSnapshot(writes[writes.length - 1] ?? null) };
}

describe('snapshot mirror', () => {
	it.each([
		['booting', ready({ phase: 'booting' })],
		['cached', ready({ phase: 'cached' })],
		['blocked', ready({ phase: 'blocked' })],
		['no account', ready({ canonicalUid: null })],
		['no count yet', ready({ todayCountLoaded: false })],
	])('leaves the stored one alone: %s', (_name, state) => {
		const { run, writes } = mirror();
		run(state);
		expect(writes).toEqual([]);
	});

	it('writes the real numbers, once per change', () => {
		const { run, writes, stored } = mirror();
		run(ready());
		run(ready());
		expect(writes).toHaveLength(1);
		expect(stored()).toEqual(snapshot({ average: 11 }));
		run(ready({ todayCount: 10 }));
		expect(stored()!.todayCount).toBe(10);
	});

	it('keeps the previous usual while the recent counts are still loading', () => {
		const { run, stored } = mirror();
		run(ready({ recentCountsLoaded: false, dailyStats: {}, snapshotAverage: 12 }));
		expect(stored()!.average).toBe(12);
	});

	it.each([
		['sign-out', ready({ phase: 'onboarding', canonicalUid: null })],
		['delete-all', ready({ userDocument: null, todayCount: 0 })],
	])('clears it on %s', (_name, state) => {
		const { run, writes } = mirror();
		run(ready());
		run(state);
		expect(writes[writes.length - 1]).toBe('');
	});
});
