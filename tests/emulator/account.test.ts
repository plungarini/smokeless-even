import { signOut } from 'firebase/auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { coldStart, emulated, newPerson, signIn, storage, until } from '../support/emulator';

vi.mock('@evenrealities/even_hub_sdk', async () => (await import('../support/emulator')).sdkMock());
vi.mock('../../src/config/env', async () => (await import('../support/emulator')).envMock());

describe.skipIf(!emulated)('Google account against the emulators', { timeout: 30_000 }, () => {
	beforeEach(() => storage.clear());

	it('signs in through the real handoff and creates the user document', async () => {
		const phone = await coldStart();
		const device = await signIn(phone, newPerson());
		expect(phone.appStore.getState()).toMatchObject({ phase: 'ready', canonicalUid: device.uid, todayCount: 0 });
		await until(async () => expect(await device.userDoc()).toHaveProperty('providers.google.email'));
		await until(async () => expect(await device.userDoc()).toHaveProperty('preferences.weekStart', 'Monday'));
		expect(await device.userDoc()).toHaveProperty('createdAt');
	});

	it('keeps createdAt and preferences on a later start', async () => {
		const phone = await coldStart();
		const device = await signIn(phone, newPerson());
		await until(async () => expect(await device.userDoc()).toHaveProperty('createdAt'));
		await device.setUser({ preferences: { weekStart: 'Sunday' } });
		const createdAt = (await device.userDoc())!.createdAt.toMillis();
		const next = await coldStart();
		await next.startBootstrap();
		await new Promise((resolve) => setTimeout(resolve, 500));
		expect((await device.userDoc())!.createdAt.toMillis()).toBe(createdAt);
		expect(next.appStore.getState().userDocument!.preferences.weekStart).toBe('Sunday');
	});

	it('logs, undoes and deletes everything', async () => {
		const phone = await coldStart();
		const device = await signIn(phone, newPerson());
		expect((await phone.appStore.logSmoke()).ok).toBe(true);
		await until(() => expect(phone.appStore.getState()).toMatchObject({ todayCount: 1 }));
		expect(phone.appStore.getState().lastSmokeAt).not.toBeNull();
		await until(() => expect(storage.get('smk.count')).toBe('1'));
		expect((await phone.appStore.logSmoke()).ok).toBe(true);
		expect(await device.count()).toBe(2);
		expect(await phone.appStore.undoLastLog()).toBe(true);
		await until(() => expect(phone.appStore.getState().todayCount).toBe(1));
		expect(await device.count()).toBe(1);
		expect(await phone.appStore.deleteAllData()).toBe(true);
		expect(await device.count()).toBe(0);
		await until(() => expect(phone.appStore.getState()).toMatchObject({ todayCount: 0, lastSmokeAt: null }));
		expect(phone.appStore.getState().userDocument).toMatchObject({ longestEverCessation: 0 });
	});

	it('shows nothing of one account to the next', async () => {
		const phone = await coldStart();
		const first = await signIn(phone, newPerson());
		await phone.appStore.logSmoke();
		await until(() => expect(storage.get('smk.count')).toBe('1'));
		await phone.resetAuthMode();
		await until(() => expect(storage.get('smokeless:snapshot')).toBe(''));
		expect(storage.get('smk.count')).toBe('');
		const second = await signIn(phone, newPerson());
		expect(second.uid).not.toBe(first.uid);
		expect(phone.appStore.getState()).toMatchObject({ canonicalUid: second.uid, todayCount: 0, lastSmokeAt: null });
		await until(() => expect(JSON.parse(storage.get('smokeless:snapshot')!)).toMatchObject({ uid: second.uid, todayCount: 0 }));
	});

	it('says so when the sign-in stops being accepted mid-session, rather than going stale', async () => {
		const phone = await coldStart();
		await signIn(phone, newPerson());
		await signOut(phone.auth);
		await until(() => expect(phone.appStore.getState()).toMatchObject({ phase: 'blocked' }));
	});

	it('refuses an expired stored session and paints nothing cached', async () => {
		const phone = await coldStart();
		await signIn(phone, newPerson());
		await until(() => expect(storage.get('smokeless:snapshot')).toBeTruthy());
		const session = JSON.parse(storage.get('smokeless:google-session')!);
		storage.set('smokeless:google-session', JSON.stringify({ ...session, expiresAt: new Date(0).toISOString() }));
		const next = await coldStart();
		await next.startBootstrap();
		expect(next.appStore.getState()).toMatchObject({ phase: 'blocked', canonicalUid: null, todayCount: 0 });
		expect(storage.get('smokeless:google-session')).toBe('');
	});

	it('drops a session the server rejects', async () => {
		const phone = await coldStart();
		await signIn(phone, newPerson());
		const session = JSON.parse(storage.get('smokeless:google-session')!);
		storage.set('smokeless:google-session', JSON.stringify({ ...session, sessionToken: 'forged' }));
		const next = await coldStart();
		await next.startBootstrap();
		expect(next.appStore.getState()).toMatchObject({ phase: 'blocked' });
		expect(storage.get('smokeless:google-session')).toBe('');
	});
});
