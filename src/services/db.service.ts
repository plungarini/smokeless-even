/**
 * Unified storage/db service.
 *
 * Every consumer (store, bootstrap, hooks) calls THIS module — never
 * `firestore.ts` or `local-repo.ts` directly. The router reads the active
 * auth mode from `appStore` and dispatches to the correct backend.
 *
 * Local mode  → Bridge Local Storage (services/local-repo.ts)
 * Google mode → Firestore              (services/firestore.ts, loaded on first use)
 *
 * Keeping the dispatch in one place means components/hooks stay agnostic
 * of persistence and both backends expose exactly the same call signatures.
 */

import type {
	AuthAccountInfo,
	EvenUserInfo,
	SmokeLogEntry,
	UserDocument,
} from '../domain/types';
import { appStore } from '../app/store';
import type { AuthMode } from './auth-mode';
import { loadCloud } from './load-cloud';
import * as localRepo from './local-repo';

function mode(): AuthMode {
	const stored = appStore.getState().authMode;
	// Default to 'local' for pure-read paths that run before onboarding
	// finishes — they'll return empty data in Local mode, which is correct.
	return stored ?? 'local';
}

/** The backend of the active mode, chosen when the call is made. */
async function repo() {
	return mode() === 'local' ? localRepo : (await loadCloud()).repo;
}

type Cloud = Awaited<ReturnType<typeof loadCloud>>;

/** Listens once the Firebase chunk is there; closing before then cancels it. */
function whenLoaded(listen: (cloud: Cloud) => () => void, onError: (error: unknown) => void): () => void {
	let closed = false;
	let stop = () => {};
	loadCloud()
		.then((cloud) => {
			if (!closed) stop = listen(cloud);
		})
		.catch(onError);
	return () => {
		closed = true;
		stop();
	};
}

export function subscribeToUserDocument(
	uid: string,
	onValue: (document: UserDocument | null) => void,
	onError: (error: unknown) => void,
): () => void {
	return mode() === 'local'
		? localRepo.subscribeToUserDocument(uid, onValue)
		: whenLoaded((cloud) => cloud.live.subscribeToUserDocument(uid, onValue, onError), onError);
}

export function subscribeToRecentLogs(
	uid: string,
	since: Date,
	onValue: (entries: SmokeLogEntry[]) => void,
	onError: (error: unknown) => void,
): () => void {
	return mode() === 'local'
		? localRepo.subscribeToRecentLogs(uid, since, onValue)
		: whenLoaded((cloud) => cloud.live.subscribeToRecentLogs(uid, since, onValue, onError), onError);
}

export function subscribeToLatestLog(
	uid: string,
	onValue: (entry: SmokeLogEntry | null) => void,
	onError: (error: unknown) => void,
): () => void {
	return mode() === 'local'
		? localRepo.subscribeToLatestLog(uid, onValue)
		: whenLoaded((cloud) => cloud.live.subscribeToLatestLog(uid, onValue, onError), onError);
}

export async function fetchLastLogEntry(uid: string): Promise<SmokeLogEntry | null> {
	return (await repo()).fetchLastLogEntry(uid);
}

export async function ensureCanonicalUserData(uid: string, evenUser: EvenUserInfo): Promise<void> {
	return (await repo()).ensureCanonicalUserData(uid, evenUser);
}

export async function upsertAuthProviderFields(uid: string, account: AuthAccountInfo): Promise<void> {
	return (await repo()).upsertAuthProviderFields(uid, account);
}

export async function addSmokeEntry(uid: string, timestamp?: Date): Promise<string> {
	return (await repo()).addSmokeEntry(uid, timestamp);
}

export async function deleteLogEntry(uid: string, logId: string): Promise<void> {
	return (await repo()).deleteLogEntry(uid, logId);
}

export async function deleteAllUserData(uid: string): Promise<void> {
	return (await repo()).deleteAllUserData(uid);
}

export async function exportLogs(uid: string) {
	return (await repo()).exportLogs(uid);
}

// ── Targeted page-specific queries ──────────────────────────────────

export async function fetchTodayEntries(uid: string): Promise<SmokeLogEntry[]> {
	return (await repo()).fetchTodayEntries(uid);
}

export async function fetchEntriesInRange(uid: string, from: Date, to: Date): Promise<SmokeLogEntry[]> {
	return (await repo()).fetchEntriesInRange(uid, from, to);
}

export async function fetchDailyCounts(uid: string, daysBack = 365): Promise<Record<string, number>> {
	return (await repo()).fetchDailyCounts(uid, daysBack);
}

export async function fetchMonthlyCounts(uid: string, monthsBack = 18): Promise<Record<string, number>> {
	return (await repo()).fetchMonthlyCounts(uid, monthsBack);
}

export async function fetchEntriesForDay(uid: string, dayKey: string): Promise<SmokeLogEntry[]> {
	return (await repo()).fetchEntriesForDay(uid, dayKey);
}

export async function fetchMonthDayKeys(uid: string, monthDate: Date): Promise<string[]> {
	return (await repo()).fetchMonthDayKeys(uid, monthDate);
}
