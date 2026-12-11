/**
 * The live data of one account: the user document, the recent logs and the newest log. Nothing is
 * reported until all three have arrived, so the account appears in one step.
 */

import type { SmokeLogEntry, UserDocument } from '../domain/types';
import { addDays, startOfDay } from '../lib/time';
import { subscribeToLatestLog, subscribeToRecentLogs, subscribeToUserDocument } from '../services/db.service';

/** The usual compares today with recent days; older ones weigh next to nothing in the average. */
export const RECENT_DAYS = 60;

export interface AccountData {
	userDocument: UserDocument | null;
	entries: SmokeLogEntry[];
	lastEntry: SmokeLogEntry | null;
}

export interface FeedHandlers {
	onFirst: (data: AccountData, since: Date) => void;
	onDocument: (document: UserDocument | null) => void;
	onLogs: (entries: SmokeLogEntry[], since: Date) => void;
	onLatest: (entry: SmokeLogEntry | null) => void;
	onError: (error: unknown) => void;
}

/** Returns the function that closes it; nothing is reported after that. */
export function openAccountFeed(uid: string, handlers: FeedHandlers): () => void {
	const since = startOfDay(addDays(new Date(), -RECENT_DAYS));
	const first: Partial<AccountData> = {};
	let complete = false;
	let closed = false;

	function receive<K extends keyof AccountData>(key: K, value: AccountData[K], update: () => void): void {
		if (closed) return;
		if (complete) return update();
		first[key] = value;
		if (Object.keys(first).length < 3) return;
		complete = true;
		handlers.onFirst(first as AccountData, since);
	}

	const onError = (error: unknown) => {
		if (!closed) handlers.onError(error);
	};
	const unsubscribers = [
		subscribeToUserDocument(uid, (doc) => receive('userDocument', doc, () => handlers.onDocument(doc)), onError),
		subscribeToRecentLogs(uid, since, (logs) => receive('entries', logs, () => handlers.onLogs(logs, since)), onError),
		subscribeToLatestLog(uid, (log) => receive('lastEntry', log, () => handlers.onLatest(log)), onError),
	];

	return () => {
		closed = true;
		for (const unsubscribe of unsubscribers) unsubscribe();
	};
}
