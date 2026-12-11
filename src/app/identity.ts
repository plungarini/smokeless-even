/** Whose data to load: the Even user in Local mode, the Firebase account in Google mode. */

import type { AuthAccountInfo } from '../domain/types';
import { tryReauthWithStoredGoogleSession, type StoredGoogleSession } from '../services/google-session';
import { loadCloud } from '../services/load-cloud';

export type Identity =
	| { account: AuthAccountInfo }
	| { blocked: string; detail: string; retryWhenOnline?: boolean };

/** Local mode: identity is the Even UID. No Firebase involvement. */
export function localAccount(uid: string): Identity {
	return { account: { uid, authProvider: 'local', googleEmail: '', googleDisplayName: '', isAnonymous: false } };
}

/** Firebase auth init can hang when IndexedDB is wiped or slow in the WebView. Cap the wait. */
async function waitForExistingSessionWithTimeout(timeoutMs: number): Promise<AuthAccountInfo | null> {
	const { auth } = await loadCloud();
	return Promise.race([
		auth.waitForExistingSession(),
		new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
	]);
}

/**
 * Bridge Local Storage is the ONLY durable persistence inside the Even Hub WebView (IndexedDB is
 * wiped on restart), so the Cloud Function re-auth path goes FIRST. Only without a Bridge token is
 * the flaky IndexedDB path tried, as a last resort.
 */
export async function resolveGoogleAccount(session: StoredGoogleSession | null): Promise<Identity> {
	const reauth = await tryReauthWithStoredGoogleSession(session);
	if (reauth.ok) {
		const account = (await loadCloud()).auth.getCurrentAccountInfo();
		return account ? { account } : { blocked: 'Could not read Google session.', detail: 'google-session:missing' };
	}
	if (reauth.reason === 'network') {
		// The token is still there, the server was not reachable: do not force a new sign-in.
		return {
			blocked: 'Could not connect to Google. Check your connection and try again.',
			detail: 'google-session:network',
			retryWhenOnline: true,
		};
	}
	const existing = await waitForExistingSessionWithTimeout(2000);
	if (existing) return { account: existing };
	return { blocked: 'Your Google session expired. Sign in again to continue.', detail: 'google-session:expired' };
}
