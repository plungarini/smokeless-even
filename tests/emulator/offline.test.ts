import { disableNetwork, enableNetwork } from 'firebase/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { coldStart, emulated, newPerson, signIn, shutDown, storage, until, type Phone } from '../support/emulator';

vi.mock('@evenrealities/even_hub_sdk', async () => (await import('../support/emulator')).sdkMock());
vi.mock('../../src/config/env', async () => (await import('../support/emulator')).envMock());

const STALL_MS = 1500;

/** Short limits, so a hang shows up in seconds. */
async function shorten() {
	const limits = await import('../../src/app/limits').catch(() => null);
	if (limits) Object.assign(limits.limits, { stallMs: STALL_MS, writeMs: STALL_MS });
}

async function cachedAccount() {
	const phone = await coldStart();
	const device = await signIn(phone, newPerson());
	await phone.appStore.logSmoke();
	await until(() => expect(JSON.parse(storage.get('smokeless:snapshot')!).todayCount).toBe(1));
	await shutDown();
	await device.log();
	return device;
}

async function startOffline(): Promise<Phone> {
	const next = await coldStart();
	await shorten();
	await disableNetwork(next.db);
	void next.startBootstrap();
	await next.firstPaintReady();
	return next;
}

describe.skipIf(!emulated)('a slow or missing connection', { timeout: 40_000 }, () => {
	beforeEach(() => storage.clear());

	it('paints the snapshot first and then the newer server data', async () => {
		const device = await cachedAccount();
		const next = await coldStart();
		void next.startBootstrap();
		await next.firstPaintReady();
		expect(next.appStore.getState()).toMatchObject({ phase: 'cached', todayCount: 1, canonicalUid: null });
		await until(() => expect(next.appStore.getState()).toMatchObject({ phase: 'ready', todayCount: 2, canonicalUid: device.uid }));
		await until(() => expect(JSON.parse(storage.get('smokeless:snapshot')!).todayCount).toBe(2));
	});

	it('never replaces the cached numbers with an empty offline answer, says so, and recovers', async () => {
		await cachedAccount();
		const next = await startOffline();
		const state = () => next.appStore.getState();
		await new Promise((resolve) => setTimeout(resolve, 500));
		expect(state()).toMatchObject({ phase: 'cached', todayCount: 1 });
		await until(() => expect(state().phase).toBe('blocked'));
		expect(state().statusMessage).toMatch(/connection/i);
		expect(JSON.parse(storage.get('smokeless:snapshot')!).todayCount).toBe(1);
		expect((await next.appStore.logSmoke()).ok).toBe(false);
		await enableNetwork(next.db);
		await vi.waitFor(() => expect(state()).toMatchObject({ phase: 'ready', todayCount: 2 }), { timeout: 20_000 });
	});

	it('does not stay stuck on a log that cannot reach the server', async () => {
		const phone = await coldStart();
		await shorten();
		const device = await signIn(phone, newPerson());
		await disableNetwork(phone.db);
		const result = await phone.appStore.logSmoke();
		expect(result).toMatchObject({ ok: false, errorMessage: expect.stringMatching(/not synced/i) });
		expect(phone.appStore.getState().mutating).toBe(false);
		await until(() => expect(phone.appStore.getState().todayCount).toBe(1));
		await enableNetwork(phone.db);
		await vi.waitFor(async () => expect(await device.count()).toBe(1), { timeout: 15_000 });
	});

	it('does not export or delete only what happens to be in memory', async () => {
		const phone = await coldStart();
		await shorten();
		const device = await signIn(phone, newPerson());
		await device.log(new Date(Date.now() - 200 * 86_400_000));
		await device.log();
		await until(() => expect(phone.appStore.getState().todayCount).toBe(1));
		await disableNetwork(phone.db);
		expect(await phone.appStore.exportLogs()).toBeNull();
		expect(await phone.appStore.deleteAllData()).toBe(false);
		await enableNetwork(phone.db);
		await new Promise((resolve) => setTimeout(resolve, 1000));
		expect(await device.count()).toBe(2);
	});

	it('shows an error when the sign-in server is unreachable, and retries when back online', async () => {
		await cachedAccount();
		const online = new EventTarget();
		vi.stubGlobal('window', online);
		const next = await coldStart({ functionsPort: 5999 });
		await next.startBootstrap().catch(() => {});
		expect(next.appStore.getState()).toMatchObject({ phase: 'blocked', statusMessage: expect.stringMatching(/connection/i) });
		expect(storage.get('smokeless:google-session')).toBeTruthy();
		const { connectFunctionsEmulator } = await import('firebase/functions');
		const { getFirebaseFunctions } = await import('../../src/lib/firebase');
		connectFunctionsEmulator(getFirebaseFunctions(), '127.0.0.1', 5001);
		online.dispatchEvent(new Event('online'));
		await until(() => expect(next.appStore.getState()).toMatchObject({ phase: 'ready', todayCount: 2 }));
		vi.unstubAllGlobals();
	});
});
