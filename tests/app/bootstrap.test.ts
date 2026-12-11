import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const storage = new Map<string, string>();
const reads: string[] = [];
let releaseLogs: () => void;
let logsGate: Promise<void>;

vi.mock('@evenrealities/even_hub_sdk', () => ({
	EvenAppMethod: {},
	waitForEvenAppBridge: async () => ({
		getUserInfo: async () => ({ uid: 42, name: 'Test' }),
		getLocalStorage: async (key: string) => {
			reads.push(key);
			if (key.startsWith('smokeless:local:logs')) await logsGate;
			return storage.get(key) ?? '';
		},
		setLocalStorage: async (key: string, value: string) => {
			storage.set(key, value);
			return true;
		},
	}),
}));

// Sign-out must not reach Firebase from a test.
vi.mock('../../src/services/auth', () => ({ signOutFirebase: vi.fn(async () => {}) }));

const midnight = new Date(new Date().setHours(0, 0, 0, 0));

async function boot() {
	vi.resetModules();
	const { appStore } = await import('../../src/app/store');
	const bootstrap = await import('../../src/app/bootstrap');
	const done = bootstrap.startBootstrap();
	await bootstrap.firstPaintReady();
	return { appStore, done, ...bootstrap };
}

describe('start with a cached snapshot (Local mode)', () => {
	beforeEach(async () => {
		storage.clear();
		reads.length = 0;
		logsGate = new Promise((resolve) => (releaseLogs = resolve));
		storage.set('smokeless:auth-mode', 'local');
		storage.set(
			'smokeless:local:logs:42',
			JSON.stringify([{ id: 'a', timestamp: midnight.toISOString(), intervalSincePrevious: null }]),
		);
		const { toDayKey } = await import('../../src/lib/time');
		storage.set(
			'smokeless:snapshot',
			JSON.stringify({
				version: 1,
				mode: 'local',
				evenUid: '42',
				uid: '42',
				day: toDayKey(new Date()),
				todayCount: 7,
				lastSmokeAt: null,
				longestEver: 100,
				todayMax: null,
				average: 11,
			}),
		);
	});
	afterEach(() => vi.restoreAllMocks());

	it('shows it first, refuses changes, then refreshes from one read of the history', async () => {
		const { appStore, done } = await boot();
		expect(appStore.getState()).toMatchObject({ phase: 'cached', todayCount: 7, canonicalUid: null });
		expect((await appStore.logSmoke()).ok).toBe(false);
		expect(await appStore.deleteEntry('a')).toBe(false);
		expect(await appStore.deleteAllData()).toBe(false);
		// The widget keeps what it had: nothing is written from cached numbers.
		expect([...storage.keys()].filter((key) => key.startsWith('smk.'))).toEqual([]);
		const before = reads.filter((key) => key === 'smokeless:local:logs:42').length;
		releaseLogs();
		await done;
		expect(appStore.getState()).toMatchObject({ phase: 'ready', todayCount: 1, canonicalUid: '42' });
		expect(before).toBe(1);
		await vi.waitFor(() => expect(JSON.parse(storage.get('smokeless:snapshot')!).todayCount).toBe(1));
		expect(storage.get('smk.count')).toBe('1');
	});

	it('ignores a start that was still loading when the user signed out', async () => {
		const { appStore, done, resetAuthMode } = await boot();
		await resetAuthMode();
		releaseLogs();
		await done;
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(appStore.getState()).toMatchObject({ phase: 'onboarding', canonicalUid: null, todayCount: 0, dailyStats: {} });
	});

	it('drops the snapshot on sign-out', async () => {
		releaseLogs();
		const { done, resetAuthMode } = await boot();
		await done;
		await resetAuthMode();
		await vi.waitFor(() => expect(storage.get('smokeless:snapshot')).toBe(''));
	});
});
