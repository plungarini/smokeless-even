import { describe, expect, it, vi } from 'vitest';
import { AppStore } from '../../src/app/store';
import { addSmokeEntry, fetchEntriesForDay, fetchTodayEntries } from '../../src/services/db.service';

vi.mock('../../src/services/db.service', () => ({
	addSmokeEntry: vi.fn(async () => 'new'),
	deleteLogEntry: vi.fn(),
	deleteAllUserData: vi.fn(),
	fetchLastLogEntry: vi.fn(async () => null),
	fetchTodayEntries: vi.fn(async () => []),
	fetchEntriesForDay: vi.fn(async () => []),
	fetchMonthDayKeys: vi.fn(async () => []),
}));

const entry = (id: string) => ({ id, timestamp: new Date(), intervalSincePrevious: null });

describe('store after a change', () => {
	it('patches the daily counts of today and of the edited past day', async () => {
		const store = new AppStore();
		store.setCanonicalUid('a');
		store.setHistoryDay('2026-01-02');
		store.setDailyStats({ '2026-01-02': 5, '2026-01-01': 3 });
		vi.mocked(fetchTodayEntries).mockResolvedValueOnce([entry('t')]);
		vi.mocked(fetchEntriesForDay).mockResolvedValueOnce([]);
		await store.deleteEntry('x');
		expect(store.getState().dailyStats).toEqual({ '2026-01-01': 3, [store.getState().today]: 1 });
	});

	it('forgets the last smoke on delete-all', async () => {
		const store = new AppStore();
		store.setCanonicalUid('a');
		store.setLastSmokeAt(new Date());
		await store.deleteAllData();
		expect(store.getState().lastSmokeAt).toBeNull();
	});

	it('keeps an empty user document after delete-all, so the phone screen stays up', async () => {
		const store = new AppStore();
		store.setCanonicalUid('a');
		store.setTodayCount(4);
		store.setUserDocument({
			createdAt: null,
			updatedAt: null,
			longestEverCessation: 500,
			todayMaxCessation: { value: 60, lastUpdated: new Date() },
			preferences: { locale: 'en', themeMode: 'dark', weekStart: 'Monday' },
			providers: { even: null, google: null },
		});
		await store.deleteAllData();
		expect(store.getState().userDocument).toMatchObject({ longestEverCessation: 0, todayMaxCessation: null });
		expect(store.getState().todayCount).toBe(0);
	});
});

describe('store at midnight', () => {
	it('does not carry yesterday\'s entries into the new day', () => {
		const store = new AppStore();
		store.applyLive({ today: '2000-01-01', todayEntries: [entry('old')] });
		store.setToday('2000-01-02');
		expect(store.getState().todayEntries).toEqual([]);
	});
});

describe('store around a failing or late read', () => {
	it('does not report a saved smoke as failed, which would invite logging it twice', async () => {
		const store = new AppStore();
		store.setCanonicalUid('a');
		vi.mocked(fetchTodayEntries).mockRejectedValueOnce(new Error('offline'));
		expect((await store.logSmoke()).ok).toBe(true);
		expect(addSmokeEntry).toHaveBeenCalled();
		expect(store.getState().mutating).toBe(false);
	});

	it('drops what was read for an account that is gone', async () => {
		const store = new AppStore();
		store.setCanonicalUid('a');
		let release: (entries: ReturnType<typeof entry>[]) => void = () => {};
		vi.mocked(fetchTodayEntries).mockReturnValueOnce(new Promise((resolve) => (release = resolve)));
		const done = store.deleteEntry('x');
		await new Promise((resolve) => setTimeout(resolve, 0));
		store.resetForReboot();
		store.setCanonicalUid('b');
		release([entry('of-a')]);
		await done;
		expect(store.getState().todayEntries).toEqual([]);
	});
});
