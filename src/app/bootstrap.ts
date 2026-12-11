import { EvenAppMethod, waitForEvenAppBridge } from '@evenrealities/even_hub_sdk';
import { missingClientEnv } from '../config/env';
import type { AuthAccountInfo } from '../domain/types';
import { toDayKey } from '../lib/time';
import { normalizeEvenUserInfo } from '../lib/even';
import { ensureCanonicalUserData, upsertAuthProviderFields } from '../services/db.service';
import { readStoredAuthMode, writeStoredAuthMode, clearStoredAuthMode, type AuthMode } from '../services/auth-mode';
import { clearStoredGoogleSession, readStoredGoogleSession } from '../services/google-session';
import { loadCloud } from '../services/load-cloud';
import { localAccount, resolveGoogleAccount } from './identity';
import { limits } from './limits';
import { loadAccount } from './load-account';
import { cachedHomeFor, readSnapshot } from './snapshot';
import { startSnapshotMirror } from './snapshot-mirror';
import { appStore } from './store';
import { startWidgetMirror } from './widget-mirror';

// ── Module-scoped lifecycle state ───────────────────────────────────

let bootstrapPromise: Promise<void> | null = null;
/** Counts the starts: whatever an older one still has in flight is ignored. */
let run = 0;
let unsubscribers: Array<() => void> = [];
let authObserverUnsub: (() => void) | null = null;
let clockTimer: ReturnType<typeof setInterval> | null = null;
let markFirstPaint: () => void = () => {};
const firstPaint = new Promise<void>((resolve) => {
	markFirstPaint = resolve;
});

/** Resolves once the first screen is known: the cached numbers, or that there are none to show. */
export function firstPaintReady(): Promise<void> {
	return firstPaint;
}

export function startBootstrap(): Promise<void> {
	if (bootstrapPromise) return bootstrapPromise;
	startWidgetMirror();
	startSnapshotMirror();
	bootstrapPromise = runBootstrap();
	return bootstrapPromise;
}

export async function rebootForUid(): Promise<void> {
	teardownSubscriptions();
	appStore.resetForReboot();
	bootstrapPromise = runBootstrap();
	return bootstrapPromise;
}

/**
 * Called by the onboarding UI when the user picks an auth mode. Persists
 * the choice via Bridge Local Storage and re-runs bootstrap end-to-end.
 */
export async function completeOnboarding(mode: AuthMode): Promise<void> {
	await writeStoredAuthMode(mode);
	teardownSubscriptions();
	appStore.resetForReboot('booting', mode);
	bootstrapPromise = runBootstrap();
	return bootstrapPromise;
}

/**
 * Called from Settings "sign out" / "delete all". Clears the stored mode
 * so the onboarding screen re-appears on next boot, and tears down any
 * Firebase session.
 */
export async function resetAuthMode(): Promise<void> {
	teardownSubscriptions();
	await clearStoredAuthMode();
	await clearStoredGoogleSession();
	try {
		await (await loadCloud()).auth.signOutFirebase();
	} catch {
		// No-op — Local mode never signed in, and Firebase may not be initialized.
	}
	appStore.resetForReboot('onboarding', null);
	bootstrapPromise = null;
}

const STALLED = 'Cannot reach your data. Check your connection: it will load when it is back.';

async function runBootstrap(): Promise<void> {
	teardownSubscriptions();
	const mine = run;
	const superseded = () => mine !== run;
	let stall: ReturnType<typeof setTimeout> | undefined;
	try {
		const bridge = await waitForEvenAppBridge();
		// Everything needed to decide what to show first, read in one go.
		const [rawUser, storedMode, snapshot, googleSession] = await Promise.all([
			typeof bridge.getUserInfo === 'function'
				? bridge.getUserInfo()
				: bridge.callEvenApp(EvenAppMethod.GetUserInfo),
			readStoredAuthMode(),
			readSnapshot(),
			readStoredGoogleSession(),
		]);
		if (superseded()) return;
		const normalized = normalizeEvenUserInfo(rawUser);
		if (!normalized) {
			appStore.setPhase(
				'blocked',
				'Unable to connect to Even. Please restart the app.',
				'even-user:normalize-failed',
			);
			return;
		}

		appStore.setEvenUser(normalized);

		// ── Auth mode gate ────────────────────────────────────────────
		if (!storedMode) {
			appStore.setAuthMode(null);
			appStore.setPhase('onboarding');
			return;
		}
		appStore.setAuthMode(storedMode);

		if (storedMode === 'google' && missingClientEnv.length > 0) {
			appStore.setPhase(
				'blocked',
				`Missing Firebase config: ${missingClientEnv.join(', ')}`,
				`missing-env:${missingClientEnv.join(',')}`,
			);
			return;
		}

		// ── Last session's numbers, while the real ones load ──────────
		const today = appStore.getState().today;
		const cached = cachedHomeFor(snapshot, storedMode, normalized.uid, googleSession, today);
		if (cached) appStore.showCached(cached);
		markFirstPaint();

		if (storedMode === 'google') {
			stall = setTimeout(() => appStore.setPhase('blocked', STALLED, 'sync:stalled'), limits.stallMs);
			unsubscribers.push(() => clearTimeout(stall));
		}

		// ── Mode-specific identity ────────────────────────────────────
		const identity =
			storedMode === 'local' ? localAccount(normalized.uid) : await resolveGoogleAccount(googleSession);
		if (superseded()) return;
		if ('blocked' in identity) {
			appStore.setPhase('blocked', identity.blocked, identity.detail);
			if (identity.retryWhenOnline) retryWhenOnline();
			return;
		}
		const activeAccount = identity.account;
		const canonicalUid = activeAccount.uid;

		// One step: the account appears with its document, today's count, last smoke and recent days.
		// Metadata writes run in the background so the UI surfaces immediately.
		const loading = loadAccount(canonicalUid, activeAccount, normalized);
		unsubscribers.push(loading.close);
		await loading.shown;
		if (superseded()) return;
		if (storedMode === 'google') {
			const { auth } = await loadCloud();
			if (superseded()) return;
			startAuthObserver(auth.observeAccountInfo);
		}
		startDayRolloverTimer();

		// Non-blocking metadata writes.
		void Promise.all([
			ensureCanonicalUserData(canonicalUid, normalized),
			upsertAuthProviderFields(canonicalUid, activeAccount),
		]).catch((error) => {
			console.warn('[Smokeless] background user-data write failed', error);
		});
	} catch (error) {
		if (superseded()) return;
		console.error('[Smokeless] bootstrap failed', error);
		appStore.setPhase('blocked', 'Smokeless could not finish startup. Please restart the app.');
		if (error instanceof Error) {
			const code =
				'code' in error && typeof (error as { code?: unknown }).code === 'string'
					? (error as { code: string }).code
					: '';
			appStore.setBootstrapError(code ? `${code}: ${error.message}` : error.message);
		} else {
			appStore.setBootstrapError(String(error));
		}
	} finally {
		clearTimeout(stall);
		// Whatever happened, the glasses must not keep waiting for a first screen.
		markFirstPaint();
	}
}

/** The sign-in server could not be reached: try once more when the phone is back online. */
function retryWhenOnline(): void {
	if (typeof window === 'undefined') return;
	const retry = () => void rebootForUid();
	window.addEventListener('online', retry, { once: true });
	unsubscribers.push(() => window.removeEventListener('online', retry));
}

type ObserveAccountInfo = Awaited<ReturnType<typeof loadCloud>>['auth']['observeAccountInfo'];

function startAuthObserver(observeAccountInfo: ObserveAccountInfo): void {
	if (authObserverUnsub) return;
	authObserverUnsub = observeAccountInfo((nextAccount) => {
		const nextUid = nextAccount?.uid ?? null;
		const prevUid = appStore.getState().canonicalUid;
		if (!nextUid || !prevUid || nextUid === prevUid) return;
		console.info('[Smokeless] firebase uid changed', { prevUid, nextUid });
		// The new uid is set by the reboot, never next to the old account's numbers.
		void rebootForUid();
	});
}

function startDayRolloverTimer(): void {
	if (clockTimer) return;
	clockTimer = setInterval(() => {
		const nextDay = toDayKey(new Date());
		if (nextDay !== appStore.getState().today) {
			appStore.setToday(nextDay);
		}
	}, 60_000);
}

function teardownSubscriptions(): void {
	run += 1;
	for (const unsub of unsubscribers) {
		try {
			unsub();
		} catch (error) {
			console.warn('[Smokeless] unsubscribe failed', error);
		}
	}
	unsubscribers = [];
}

export type { AuthAccountInfo };
