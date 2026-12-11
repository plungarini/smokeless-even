/** Puts an account's live data into the store, and keeps it there. */

import type { AuthAccountInfo, EvenUserInfo, UserDocument } from '../domain/types';
import { openAccountFeed, type AccountData } from './account-feed';
import { documentPatch, latestPatch, logsPatch } from './live-data';
import { appStore } from './store';

const LOST = 'Lost the connection to your account. Close Smokeless and open it again.';

export interface AccountLoad {
	/** Resolves once the account is on screen, or when closed before that. */
	shown: Promise<void>;
	close: () => void;
}

export function loadAccount(uid: string, accountInfo: AuthAccountInfo, even: EvenUserInfo): AccountLoad {
	let close = () => {};
	const shown = new Promise<void>((resolve, reject) => {
		const apply = appStore.applyLive.bind(appStore);
		const closeFeed = openAccountFeed(uid, {
			onFirst: (data: AccountData, since: Date) => {
				appStore.commitBoot({
					...logsPatch(appStore.getState(), data.entries, since),
					accountInfo,
					canonicalUid: uid,
					userDocument: data.userDocument ?? buildMinimalDocument(even),
					lastSmokeAt: data.lastEntry?.timestamp ?? null,
				});
				resolve();
			},
			onDocument: (document) => apply(documentPatch(appStore.getState(), document)),
			onLogs: (entries, since) => apply(logsPatch(appStore.getState(), entries, since)),
			onLatest: (entry) => apply(latestPatch(entry)),
			onError: (error) => {
				console.warn('[Smokeless] live data failed', error);
				// A dead listener never recovers: after boot, stale numbers must not pass as live ones.
				if (appStore.getState().phase === 'ready') appStore.setPhase('blocked', LOST, 'live-data:failed');
				reject(error);
			},
		});
		close = () => {
			closeFeed();
			resolve();
		};
	});
	return { shown, close };
}

/** Stands in for a user document that does not exist yet. */
function buildMinimalDocument(even: EvenUserInfo): UserDocument {
	return {
		createdAt: null,
		updatedAt: null,
		longestEverCessation: 0,
		todayMaxCessation: null,
		preferences: { locale: 'en', themeMode: 'dark', weekStart: 'Monday' },
		providers: {
			google: null,
			even: { uid: even.uid, name: even.name, avatar: even.avatar, country: even.country, linkedAt: null },
		},
	};
}
