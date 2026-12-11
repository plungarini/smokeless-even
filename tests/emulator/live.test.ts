import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, startOfDay, toDayKey } from '../../src/lib/time';
import { coldStart, emulated, newPerson, signIn, storage, until } from '../support/emulator';

vi.mock('@evenrealities/even_hub_sdk', async () => (await import('../support/emulator')).sdkMock());
vi.mock('../../src/config/env', async () => (await import('../support/emulator')).envMock());

const noon = (daysAgo: number) => new Date(addDays(startOfDay(new Date()), -daysAgo).getTime() + 12 * 3_600_000);

describe.skipIf(!emulated)('changes made on a second device', { timeout: 30_000 }, () => {
	beforeEach(() => storage.clear());
	afterEach(() => vi.useRealTimers());

	it('updates count, last smoke, daily counts, the usual and the widget', async () => {
		const phone = await coldStart();
		const device = await signIn(phone, newPerson());
		const state = () => phone.appStore.getState();
		const at = new Date();
		const id = await device.log(at);
		await until(() => expect(state().todayCount).toBe(1));
		await until(() => expect(state().lastSmokeAt?.getTime()).toBe(at.getTime()));
		expect(state().dailyStats[state().today]).toBe(1);
		await until(() => expect(storage.get('smk.last')).toBe(String(at.getTime())));
		await device.log(noon(1));
		await device.log(noon(1));
		await until(() => expect(state().dailyStats[toDayKey(noon(1))]).toBe(2));
		await until(() => expect(storage.get('smk.avg')).toBe('2'));
		await device.remove(id);
		await until(() => expect(state().todayCount).toBe(0));
		await until(() => expect(state().lastSmokeAt?.getTime()).toBe(noon(1).getTime()));
	});

	it('keeps an open history day and month in step', async () => {
		const phone = await coldStart();
		const device = await signIn(phone, newPerson());
		const state = () => phone.appStore.getState();
		phone.appStore.setHistoryDay(toDayKey(noon(1)));
		await device.log(noon(1));
		await until(() => expect(state().historyDayEntries).toHaveLength(1));
		expect(state().monthDayKeys).toContain(toDayKey(noon(1)));
	});

	it('takes over bests and a delete-all', async () => {
		const phone = await coldStart();
		const device = await signIn(phone, newPerson());
		const state = () => phone.appStore.getState();
		await device.log();
		await until(async () => expect(await device.userDoc()).toBeDefined());
		await device.setUser({ longestEverCessation: 999 });
		await until(() => expect(state().userDocument?.longestEverCessation).toBe(999));
		await device.wipe();
		await until(() => expect(state()).toMatchObject({ todayCount: 0, lastSmokeAt: null }));
		await until(() => expect(state().userDocument).toMatchObject({ longestEverCessation: 0 }));
	});

	it('keeps counting after midnight', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		const midnight = startOfDay(addDays(new Date(), 0)).getTime();
		vi.setSystemTime(midnight - 60_000);
		const phone = await coldStart();
		const device = await signIn(phone, newPerson());
		const state = () => phone.appStore.getState();
		await device.log(new Date());
		await until(() => expect(state().todayCount).toBe(1));
		vi.setSystemTime(midnight + 60_000);
		await phone.appStore.logSmoke();
		await until(() => expect(state()).toMatchObject({ today: toDayKey(new Date()), todayCount: 1 }));
		expect(state().dailyStats[toDayKey(new Date(midnight - 60_000))]).toBe(1);
		await device.log(new Date());
		await until(() => expect(state().todayCount).toBe(2));
	});
});
