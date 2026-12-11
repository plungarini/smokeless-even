/**
 * Firebase bootstrap — LAZY.
 *
 * In Local auth mode the app must never initialize Firebase. To enforce
 * that, this module does zero work at import time: the app/services layer
 * only hits Firebase through the exported proxies (or getters) below, and
 * the first call materializes the SDK. In Local mode nothing here is
 * invoked, so no network calls, no IndexedDB writes, no auth state.
 *
 * Firestore/Firebase-JS rebuilds instances internally when `getAuth()` etc.
 * are called repeatedly, so the lazy-cache pattern here is required to
 * avoid re-init warnings.
 */

import { type FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
	type Auth,
	inMemoryPersistence,
	initializeAuth,
	onAuthStateChanged,
	type PopupRedirectResolver,
	type User,
} from 'firebase/auth';
import {
	type Firestore,
	getFirestore,
	initializeFirestore,
	memoryLocalCache,
} from 'firebase/firestore';
import { type Functions, getFunctions } from 'firebase/functions';
import { env } from '../config/env';

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let firestoreInstance: Firestore | null = null;
let functionsInstance: Functions | null = null;

function ensureApp(): FirebaseApp {
	if (appInstance) return appInstance;
	appInstance = getApps().find((app) => app.name === '[DEFAULT]') ?? initializeApp(env.firebaseConfig);
	return appInstance;
}

/**
 * The app signs in with custom tokens only, so it passes no popup resolver and that code stays out of
 * its bundle. The linker page passes one on its first call.
 */
export function getFirebaseAuth(popupRedirectResolver?: PopupRedirectResolver): Auth {
	// Use in-memory persistence because browser IndexedDB is wiped on
	// every WebView restart inside Even Hub. We manage our own durable
	// session via Bridge Local Storage + Cloud Function custom tokens.
	authInstance ??= initializeAuth(ensureApp(), { persistence: inMemoryPersistence, popupRedirectResolver });
	return authInstance;
}

export function getFirebaseDb(): Firestore {
	if (firestoreInstance) return firestoreInstance;
	const app = ensureApp();
	try {
		// Force memory-only cache so Firestore never touches IndexedDB,
		// which throws AbortError inside the Even Hub WebView.
		firestoreInstance = initializeFirestore(app, {
			localCache: memoryLocalCache(),
			experimentalAutoDetectLongPolling: true,
		});
	} catch {
		firestoreInstance = getFirestore(app);
	}
	return firestoreInstance;
}

export function getFirebaseFunctions(): Functions {
	if (functionsInstance) return functionsInstance;
	functionsInstance = getFunctions(ensureApp(), env.firebaseFunctionsRegion);
	return functionsInstance;
}

export async function waitForInitialAuthState(): Promise<void> {
	await new Promise<void>((resolve) => {
		const unsubscribe = onAuthStateChanged(getFirebaseAuth(), () => {
			unsubscribe();
			resolve();
		});
	});
}

export function subscribeToAuthState(onValue: (user: User | null) => void): () => void {
	return onAuthStateChanged(getFirebaseAuth(), onValue);
}
