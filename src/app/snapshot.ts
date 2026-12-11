/**
 * The numbers home needs, kept in bridge storage so the next start can paint them at once.
 * It names the account it belongs to and is only ever shown to that one.
 */

import type { UserDocument } from '../domain/types';
import type { AuthMode } from '../services/auth-mode';
import { bridgeStorageGet } from '../services/bridge-storage';
import type { StoredGoogleSession } from '../services/google-session';
import type { AppState } from './store';

export const SNAPSHOT_KEY = 'smokeless:snapshot';

export interface HomeSnapshot {
	version: 1;
	mode: AuthMode;
	evenUid: string;
	/** The account: the Even uid in Local mode, the Firebase uid in Google mode. */
	uid: string;
	/** The day `todayCount` was counted on. */
	day: string;
	todayCount: number;
	lastSmokeAt: number | null;
	longestEver: number;
	todayMax: { value: number; at: number } | null;
	/** Weighted daily average, or null when it was not known yet. */
	average: number | null;
}

type CachedHome = Pick<AppState, 'todayCount' | 'lastSmokeAt' | 'userDocument' | 'snapshotAverage'>;

export function parseSnapshot(raw: string | null): HomeSnapshot | null {
	if (!raw) return null;
	try {
		const value = JSON.parse(raw) as HomeSnapshot;
		const valid = value?.version === 1 && Number.isFinite(value.todayCount) && Number.isFinite(value.longestEver);
		return valid ? value : null;
	} catch {
		return null;
	}
}

export async function readSnapshot(): Promise<HomeSnapshot | null> {
	return parseSnapshot(await bridgeStorageGet(SNAPSHOT_KEY));
}

/** What to paint from the snapshot, or null when it is not this account's. */
export function cachedHomeFor(
	snapshot: HomeSnapshot | null,
	mode: AuthMode,
	evenUid: string,
	googleSession: StoredGoogleSession | null,
	today: string,
): CachedHome | null {
	if (!snapshot || snapshot.mode !== mode || snapshot.evenUid !== evenUid) return null;
	if (snapshot.uid !== accountUid(mode, evenUid, googleSession)) return null;
	return {
		todayCount: snapshot.day === today ? snapshot.todayCount : 0,
		lastSmokeAt: snapshot.lastSmokeAt === null ? null : new Date(snapshot.lastSmokeAt),
		userDocument: cachedDocument(snapshot),
		snapshotAverage: snapshot.average,
	};
}

/** The account about to be loaded, as far as bridge storage can tell. */
function accountUid(mode: AuthMode, evenUid: string, session: StoredGoogleSession | null): string | null {
	if (mode === 'local') return evenUid;
	return session && Date.parse(session.expiresAt) > Date.now() ? session.firebaseUid : null;
}

/** Only the bests are real; the rest of the document is filled in by the first fetch. */
function cachedDocument({ longestEver, todayMax }: HomeSnapshot): UserDocument {
	return {
		createdAt: null,
		updatedAt: null,
		longestEverCessation: longestEver,
		todayMaxCessation: todayMax ? { value: todayMax.value, lastUpdated: new Date(todayMax.at) } : null,
		preferences: { locale: 'en', themeMode: 'dark', weekStart: 'Monday' },
		providers: { google: null, even: null },
	};
}
