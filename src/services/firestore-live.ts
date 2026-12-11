/**
 * The live listeners of Google mode. The cache is memory only, so until the server has answered once,
 * an answer from the cache is not news: offline it is simply empty.
 */

import { type DocumentSnapshot, type QuerySnapshot, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import type { SmokeLogEntry, UserDocument } from '../domain/types';
import { logsRef, mapLogSnapshot, mapUserDocument, userRef } from './firestore';

type OnError = (error: unknown) => void;

/** Passes a value on only when it differs from the last one. */
function onChange<T>(next: (value: T) => void): (value: T) => void {
	let last: string | undefined;
	return (value) => {
		const signature = JSON.stringify(value);
		if (signature === last) return;
		last = signature;
		next(value);
	};
}

/** Drops cached answers until the first one from the server. */
function fromServerFirst<S extends DocumentSnapshot | QuerySnapshot>(next: (snapshot: S) => void) {
	let synced = false;
	return (snapshot: S) => {
		if (!synced && snapshot.metadata.fromCache) return;
		synced = true;
		next(snapshot);
	};
}

export function subscribeToUserDocument(
	uid: string,
	onValue: (document: UserDocument | null) => void,
	onError: OnError,
): () => void {
	const emit = onChange(onValue);
	return onSnapshot(
		userRef(uid),
		{ includeMetadataChanges: true },
		fromServerFirst<DocumentSnapshot>((snapshot) => emit(mapUserDocument(snapshot))),
		onError,
	);
}

/** Every log from `since` on, oldest first. No upper bound, so it stays current past midnight. */
export function subscribeToRecentLogs(
	uid: string,
	since: Date,
	onValue: (entries: SmokeLogEntry[]) => void,
	onError: OnError,
): () => void {
	const emit = onChange(onValue);
	return onSnapshot(
		query(logsRef(uid), where('timestamp', '>=', since), orderBy('timestamp', 'asc')),
		{ includeMetadataChanges: true },
		fromServerFirst<QuerySnapshot>((snapshot) => emit(snapshot.docs.map(mapLogSnapshot))),
		onError,
	);
}

/** The newest log of all, however old. */
export function subscribeToLatestLog(
	uid: string,
	onValue: (entry: SmokeLogEntry | null) => void,
	onError: OnError,
): () => void {
	const emit = onChange(onValue);
	return onSnapshot(
		query(logsRef(uid), orderBy('timestamp', 'desc'), limit(1)),
		{ includeMetadataChanges: true },
		fromServerFirst<QuerySnapshot>((snapshot) => {
			const newest = snapshot.docs[0];
			emit(newest ? mapLogSnapshot(newest) : null);
		}),
		onError,
	);
}
