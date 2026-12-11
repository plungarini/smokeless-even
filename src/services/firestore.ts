import {
	type DocumentSnapshot,
	type QueryDocumentSnapshot,
	type Timestamp,
	collection,
	deleteDoc,
	doc,
	getDoc,
	getDocs,
	getDocsFromServer,
	limit,
	orderBy,
	query,
	serverTimestamp,
	setDoc,
	startAfter,
	where,
	writeBatch,
} from 'firebase/firestore';
import type {
	AuthAccountInfo,
	EvenUserInfo,
	SmokeLogEntry,
	UserDocument,
	UserEvenProvider,
	UserGoogleProvider,
	UserPreferences,
} from '../domain/types';
import { getFirebaseDb } from '../lib/firebase';
import { addDays, parseDayKey, startOfDay, toDayKey, toMonthKey } from '../lib/time';

const DEFAULT_PREFERENCES: UserPreferences = {
	locale: 'en',
	themeMode: 'dark',
	weekStart: 'Monday',
};

export function userRef(uid: string) {
	return doc(getFirebaseDb(), 'users', uid);
}

export function logsRef(uid: string) {
	return collection(getFirebaseDb(), 'users', uid, 'logs');
}

function toDate(value: unknown): Date | null {
	if (!value) return null;
	if (
		typeof value === 'object' &&
		value !== null &&
		'toDate' in value &&
		typeof (value as Timestamp).toDate === 'function'
	) {
		return (value as Timestamp).toDate();
	}
	return null;
}

function mapEvenProvider(value: unknown): UserEvenProvider | null {
	if (!value || typeof value !== 'object') return null;
	const provider = value as Record<string, unknown>;
	const uid = String(provider.uid ?? '');
	if (!uid) return null;
	return {
		uid,
		name: String(provider.name ?? ''),
		avatar: String(provider.avatar ?? ''),
		country: String(provider.country ?? 'US'),
		linkedAt: toDate(provider.linkedAt),
	};
}

function mapGoogleProvider(value: unknown): UserGoogleProvider | null {
	if (!value || typeof value !== 'object') return null;
	const provider = value as Record<string, unknown>;
	const uid = String(provider.uid ?? '');
	if (!uid) return null;
	return {
		uid,
		email: String(provider.email ?? ''),
		displayName: String(provider.displayName ?? ''),
		linkedAt: toDate(provider.linkedAt),
	};
}

export function mapUserDocument(snapshot: DocumentSnapshot): UserDocument | null {
	if (!snapshot.exists()) return null;

	const data = snapshot.data({ serverTimestamps: 'estimate' }) ?? {};
	const preferences = (data.preferences as Record<string, unknown> | undefined) ?? {};
	const providers = (data.providers as Record<string, unknown> | undefined) ?? {};

	return {
		createdAt: toDate(data.createdAt),
		updatedAt: toDate(data.updatedAt),
		longestEverCessation: Number(data.longestEverCessation ?? 0),
		todayMaxCessation:
			data.todayMaxCessation && typeof data.todayMaxCessation === 'object'
				? {
						value: Number((data.todayMaxCessation as Record<string, unknown>).value ?? 0),
						lastUpdated: toDate((data.todayMaxCessation as Record<string, unknown>).lastUpdated),
					}
				: null,
		preferences: {
			locale: String(preferences.locale ?? DEFAULT_PREFERENCES.locale),
			themeMode: String(preferences.themeMode ?? DEFAULT_PREFERENCES.themeMode),
			weekStart: String(preferences.weekStart ?? DEFAULT_PREFERENCES.weekStart),
		},
		providers: {
			google: mapGoogleProvider(providers.google),
			even: mapEvenProvider(providers.even),
		},
	};
}

export function mapLogSnapshot(snapshot: DocumentSnapshot | QueryDocumentSnapshot): SmokeLogEntry {
	const data = snapshot.data() ?? {};
	return {
		id: snapshot.id,
		timestamp: toDate(data.timestamp) ?? new Date(),
		intervalSincePrevious:
			typeof data.intervalSincePrevious === 'number'
				? data.intervalSincePrevious
				: Number(data.intervalSincePrevious ?? null),
	};
}

function buildDefaultUserDocument(evenUser: EvenUserInfo): Omit<UserDocument, 'createdAt' | 'updatedAt'> {
	return {
		longestEverCessation: 0,
		todayMaxCessation: null,
		preferences: DEFAULT_PREFERENCES,
		providers: {
			google: null,
			even: {
				uid: evenUser.uid,
				name: evenUser.name,
				avatar: evenUser.avatar,
				country: evenUser.country,
				linkedAt: null,
			},
		},
	};
}

function buildTodayMaxCessation(
	entries: SmokeLogEntry[],
	now = new Date(),
): { value: number; lastUpdated: Date } | null {
	const dayStart = startOfDay(now);
	const sorted = [...entries].sort((left, right) => left.timestamp.getTime() - right.timestamp.getTime());
	let maxSeconds = 0;
	let hasSmokesToday = false;
	let previousTimestamp: Date | null = null;

	for (const entry of sorted) {
		if (entry.timestamp < dayStart) {
			previousTimestamp = entry.timestamp;
			continue;
		}
		hasSmokesToday = true;
		// Use the actual gap between consecutive smokes (matching Flutter's intervalSincePrevious logic).
		// No tail included — the live running time is added in the display layer only.
		if (previousTimestamp !== null) {
			const gapSeconds = Math.max(0, Math.round((entry.timestamp.getTime() - previousTimestamp.getTime()) / 1000));
			maxSeconds = Math.max(maxSeconds, gapSeconds);
		}
		previousTimestamp = entry.timestamp;
	}

	// Only persist if there was at least one smoke today (produces a closed gap to store).
	if (!hasSmokesToday) return null;

	return {
		value: maxSeconds,
		lastUpdated: now,
	};
}

/** Whole-history reads ask the server: offline, memory holds only part of it. */
async function getLogPage(uid: string, pageSize: number, cursor: QueryDocumentSnapshot | null) {
	return cursor
		? getDocsFromServer(query(logsRef(uid), orderBy('timestamp', 'desc'), startAfter(cursor), limit(pageSize)))
		: getDocsFromServer(query(logsRef(uid), orderBy('timestamp', 'desc'), limit(pageSize)));
}

async function clearLogs(uid: string): Promise<void> {
	while (true) {
		const snapshot = await getDocsFromServer(query(logsRef(uid), orderBy('timestamp'), limit(200)));
		if (snapshot.empty) break;

		const batch = writeBatch(getFirebaseDb());
		snapshot.forEach((docSnapshot) => batch.delete(docSnapshot.ref));
		await batch.commit();

		if (snapshot.size < 200) break;
	}
}

export async function fetchLastLogEntry(uid: string): Promise<SmokeLogEntry | null> {
	const snapshot = await getDocs(query(logsRef(uid), orderBy('timestamp', 'desc'), limit(1)));
	if (snapshot.empty) return null;
	return mapLogSnapshot(snapshot.docs[0]!);
}

export async function fetchAllLogEntries(uid: string): Promise<SmokeLogEntry[]> {
	const entries: SmokeLogEntry[] = [];
	let cursor: QueryDocumentSnapshot | null = null;

	while (true) {
		const snapshot = await getLogPage(uid, 200, cursor);
		if (snapshot.empty) break;

		snapshot.forEach((docSnapshot) => {
			entries.push(mapLogSnapshot(docSnapshot));
		});

		cursor = snapshot.docs[snapshot.docs.length - 1] ?? null;
		if (snapshot.size < 200) break;
	}

	return entries.sort((left, right) => left.timestamp.getTime() - right.timestamp.getTime());
}

export async function ensureCanonicalUserData(firebaseUid: string, evenUser: EvenUserInfo): Promise<void> {
	const defaults = buildDefaultUserDocument(evenUser);
	const existing = (await getDoc(userRef(firebaseUid))).data() ?? {};
	// NOTE: longestEverCessation and todayMaxCessation are intentionally excluded here.
	// They are computed values managed exclusively by updateUserMetricsFast (called on every
	// addSmokeEntry). Writing defaults here would reset them on every boot.
	// The Google provider is written by upsertAuthProviderFields, which runs alongside this.
	await setDoc(
		userRef(firebaseUid),
		{
			// Set once: these belong to the account, not to this boot.
			...(existing.preferences ? {} : { preferences: defaults.preferences }),
			...(existing.createdAt ? {} : { createdAt: serverTimestamp() }),
			providers: {
				even: {
					...defaults.providers.even,
					linkedAt: serverTimestamp(),
				},
			},
			updatedAt: serverTimestamp(),
		},
		{ merge: true },
	);
}

export async function upsertAuthProviderFields(uid: string, account: AuthAccountInfo): Promise<void> {
	if (account.authProvider !== 'google') return;
	await setDoc(
		userRef(uid),
		{
			providers: {
				google: {
					uid: account.uid,
					email: account.googleEmail,
					displayName: account.googleDisplayName,
					linkedAt: serverTimestamp(),
				},
			},
			updatedAt: serverTimestamp(),
		},
		{ merge: true },
	);
}

/**
 * Incrementally update user metrics after a single log add/delete.
 * Only fetches today's entries (typically 0-20) instead of the entire
 * history, so it runs in O(today_count) instead of O(total_count).
 */
async function updateUserMetricsFast(
	uid: string,
	newTimestamp: Date,
	newInterval: number | null,
): Promise<void> {
	const now = new Date();
	const dayStart = startOfDay(now);
	const newEntryIsToday = newTimestamp >= dayStart;

	// Fetch user doc + today's entries in parallel.
	const [userDocSnap, todaySnap] = await Promise.all([
		getDoc(userRef(uid)),
		newEntryIsToday
			? getDocs(query(logsRef(uid), where('timestamp', '>=', dayStart), orderBy('timestamp', 'asc')))
			: Promise.resolve(null),
	]);

	const data = userDocSnap.exists() ? userDocSnap.data()! : {};
	const currentLongest = Number(data.longestEverCessation ?? 0);

	let newLongest = currentLongest;
	if (newInterval !== null && newInterval > currentLongest) {
		newLongest = newInterval;
	}

	let newTodayMax: { value: number; lastUpdated: Date } | null = null;
	if (newEntryIsToday && todaySnap) {
		const todayEntries = todaySnap.docs.map(mapLogSnapshot);
		newTodayMax = buildTodayMaxCessation(todayEntries, now);
	}

	const currentTodayMax = (data as Record<string, unknown>).todayMaxCessation;
	const currentTodayMaxValue =
		currentTodayMax && typeof currentTodayMax === 'object' && 'value' in currentTodayMax
			? Number((currentTodayMax as Record<string, unknown>).value ?? 0)
			: 0;
	const newTodayMaxValue = newTodayMax?.value ?? 0;

	const shouldUpdateLongest = newLongest !== currentLongest;
	const shouldUpdateToday = newEntryIsToday && newTodayMaxValue !== currentTodayMaxValue;

	if (shouldUpdateLongest || shouldUpdateToday) {
		await setDoc(
			userRef(uid),
			{
				...(shouldUpdateLongest ? { longestEverCessation: newLongest } : {}),
				...(shouldUpdateToday ? { todayMaxCessation: newTodayMax } : {}),
				updatedAt: serverTimestamp(),
			},
			{ merge: true },
		);
	}
}

export async function addSmokeEntry(uid: string, timestamp = new Date()): Promise<string> {
	// Fast targeted queries: only fetch the immediate neighbours instead of
	// the entire log history. This turns an O(n) operation into O(1).
	const [previousSnap, nextSnap] = await Promise.all([
		getDocs(query(logsRef(uid), where('timestamp', '<=', timestamp), orderBy('timestamp', 'desc'), limit(1))),
		getDocs(query(logsRef(uid), where('timestamp', '>', timestamp), orderBy('timestamp', 'asc'), limit(1))),
	]);

	const previous = previousSnap.empty ? null : mapLogSnapshot(previousSnap.docs[0]!);
	const next = nextSnap.empty ? null : mapLogSnapshot(nextSnap.docs[0]!);

	const intervalSincePrevious = previous
		? Math.max(0, Math.round((timestamp.getTime() - previous.timestamp.getTime()) / 1000))
		: null;

	const logDoc = doc(logsRef(uid));

	// Batch both writes in a single round-trip.
	const batch = writeBatch(getFirebaseDb());
	batch.set(logDoc, { timestamp, intervalSincePrevious });
	if (next) {
		batch.update(doc(getFirebaseDb(), 'users', uid, 'logs', next.id), {
			intervalSincePrevious: Math.max(
				0,
				Math.round((next.timestamp.getTime() - timestamp.getTime()) / 1000),
			),
		});
	}
	await batch.commit();

	// Recompute metrics in the background so the UI returns immediately.
	// If this fails the log is still safely written; metrics will be stale
	// until the next add/delete corrects them.
	void updateUserMetricsFast(uid, timestamp, intervalSincePrevious).catch((err) => {
		console.warn('[firestore] background metrics update failed', err);
	});

	return logDoc.id;
}

export async function deleteLogEntry(uid: string, logId: string): Promise<void> {
	// Fetch the entry to delete by ID directly (fast).
	const entrySnap = await getDoc(doc(getFirebaseDb(), 'users', uid, 'logs', logId));
	if (!entrySnap.exists()) return;
	const entry = mapLogSnapshot(entrySnap);

	// Find previous and next neighbors with targeted queries.
	// Use >= for next so we don't skip entries at the exact same timestamp
	// (possible with past entries), then filter out the deleted doc itself.
	const [previousSnap, nextSnap] = await Promise.all([
		getDocs(query(logsRef(uid), where('timestamp', '<', entry.timestamp), orderBy('timestamp', 'desc'), limit(1))),
		getDocs(query(logsRef(uid), where('timestamp', '>=', entry.timestamp), orderBy('timestamp', 'asc'), limit(2))),
	]);

	const previous = previousSnap.empty ? null : mapLogSnapshot(previousSnap.docs[0]!);
	const next = nextSnap.docs
		.map(mapLogSnapshot)
		.filter((doc) => doc.id !== entry.id)[0] ?? null;

	const batch = writeBatch(getFirebaseDb());
	batch.delete(doc(getFirebaseDb(), 'users', uid, 'logs', logId));

	if (next) {
		batch.update(doc(getFirebaseDb(), 'users', uid, 'logs', next.id), {
			intervalSincePrevious: previous
				? Math.max(0, Math.round((next.timestamp.getTime() - previous.timestamp.getTime()) / 1000))
				: null,
		});
	}

	await batch.commit();
	// Metrics are updated opportunistically on add; delete skips the
	// expensive full-history recompute to keep the UI responsive.
}

export async function exportLogs(
	uid: string,
): Promise<{ exportedAt: string; logs: Array<Record<string, string | number | null>> }> {
	const entries = await fetchAllLogEntries(uid);
	return {
		exportedAt: new Date().toISOString(),
		logs: entries
			.sort((left, right) => right.timestamp.getTime() - left.timestamp.getTime())
			.map((entry) => ({
				id: entry.id,
				timestamp: entry.timestamp.toISOString(),
				intervalSincePrevious: entry.intervalSincePrevious,
			})),
	};
}

export async function deleteAllUserData(uid: string): Promise<void> {
	await clearLogs(uid);
	await deleteDoc(userRef(uid));
}

// ── Targeted page-specific queries ──────────────────────────────────

export async function fetchTodayEntries(uid: string): Promise<SmokeLogEntry[]> {
	const now = new Date();
	const dayStart = startOfDay(now);
	const snapshot = await getDocs(
		query(logsRef(uid), where('timestamp', '>=', dayStart), orderBy('timestamp', 'asc')),
	);
	return snapshot.docs.map(mapLogSnapshot);
}

export async function fetchEntriesInRange(uid: string, from: Date, to: Date): Promise<SmokeLogEntry[]> {
	const snapshot = await getDocs(
		query(logsRef(uid), where('timestamp', '>=', from), where('timestamp', '<=', to), orderBy('timestamp', 'asc')),
	);
	return snapshot.docs.map(mapLogSnapshot);
}

export async function fetchDailyCounts(uid: string, daysBack = 365): Promise<Record<string, number>> {
	const start = addDays(new Date(), -daysBack);
	const snapshot = await getDocs(
		query(logsRef(uid), where('timestamp', '>=', start), orderBy('timestamp', 'asc')),
	);
	const counts: Record<string, number> = {};
	for (const doc of snapshot.docs) {
		const entry = mapLogSnapshot(doc);
		const key = toDayKey(entry.timestamp);
		counts[key] = (counts[key] ?? 0) + 1;
	}
	return counts;
}

export async function fetchMonthlyCounts(uid: string, monthsBack = 18): Promise<Record<string, number>> {
	const start = new Date(new Date().getFullYear(), new Date().getMonth() - (monthsBack - 1), 1);
	const snapshot = await getDocs(
		query(logsRef(uid), where('timestamp', '>=', start), orderBy('timestamp', 'asc')),
	);
	const counts: Record<string, number> = {};
	for (const doc of snapshot.docs) {
		const entry = mapLogSnapshot(doc);
		const key = toMonthKey(entry.timestamp);
		counts[key] = (counts[key] ?? 0) + 1;
	}
	return counts;
}

export async function fetchEntriesForDay(uid: string, dayKey: string): Promise<SmokeLogEntry[]> {
	const dayStart = parseDayKey(dayKey);
	const dayEnd = addDays(dayStart, 1);
	const snapshot = await getDocs(
		query(logsRef(uid), where('timestamp', '>=', dayStart), where('timestamp', '<', dayEnd), orderBy('timestamp', 'desc')),
	);
	return snapshot.docs.map(mapLogSnapshot);
}

export async function fetchMonthDayKeys(uid: string, monthDate: Date): Promise<string[]> {
	const monthStartDate = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
	const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1);
	const snapshot = await getDocs(
		query(logsRef(uid), where('timestamp', '>=', monthStartDate), where('timestamp', '<', monthEnd), orderBy('timestamp', 'asc')),
	);
	const seen = new Set<string>();
	for (const doc of snapshot.docs) {
		const entry = mapLogSnapshot(doc);
		seen.add(toDayKey(entry.timestamp));
	}
	return [...seen];
}
