/**
 * A phone running the app against the Firebase emulators. Test files mock the Even SDK and the env
 * with `sdkMock` and `envMock`, so nothing can reach a real project.
 */

import { deleteApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential, signOut } from 'firebase/auth';
import { addDoc, collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, setDoc } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import { vi } from 'vitest';

export const emulated = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

const REGION = 'europe-west1';
const HOST = '127.0.0.1';
const config = { apiKey: 'demo-key', authDomain: 'demo-smokeless.firebaseapp.com', projectId: 'demo-smokeless', appId: 'demo' };

/** Bridge storage outlives a cold start, so it lives outside the module graph. */
const globals = globalThis as { __bridge?: Map<string, string> };
export const storage = (globals.__bridge ??= new Map<string, string>());

export const envMock = () => ({
	env: { firebaseConfig: config, firebaseFunctionsRegion: REGION, linkSiteUrl: 'http://localhost/link' },
	missingClientEnv: [] as string[],
});

export const sdkMock = () => ({
	EvenAppMethod: {},
	waitForEvenAppBridge: async () => ({
		getUserInfo: async () => ({ uid: 42, name: 'Test', country: 'IT' }),
		getLocalStorage: async (key: string) => storage.get(key) ?? '',
		setLocalStorage: async (key: string, value: string) => {
			storage.set(key, value);
			return true;
		},
	}),
});

export interface PhoneOptions {
	functionsPort?: number;
}

/** Kills the WebView: its listeners stop and Firebase forgets everything. */
export async function shutDown() {
	for (const app of getApps()) {
		if (app.name !== '[DEFAULT]') continue;
		// In one Node process the in-memory sign-in would otherwise outlive the app.
		await signOut(getAuth(app));
		await deleteApp(app);
	}
}

/** A cold start of the WebView: fresh modules, no Firebase memory, same bridge storage. */
export async function coldStart({ functionsPort = 5001 }: PhoneOptions = {}) {
	await shutDown();
	vi.resetModules();
	const firebase = await import('../../src/lib/firebase');
	connectAuthEmulator(firebase.getFirebaseAuth(), `http://${HOST}:9099`, { disableWarnings: true });
	connectFirestoreEmulator(firebase.getFirebaseDb(), HOST, 8085);
	connectFunctionsEmulator(firebase.getFirebaseFunctions(), HOST, functionsPort);
	const { appStore } = await import('../../src/app/store');
	const bootstrap = await import('../../src/app/bootstrap');
	const handoff = await import('../../src/services/google-handoff');
	return { appStore, ...bootstrap, ...handoff, db: firebase.getFirebaseDb(), auth: firebase.getFirebaseAuth() };
}

export type Phone = Awaited<ReturnType<typeof coldStart>>;

let sequence = 0;
export const newPerson = () => `p${Date.now().toString(36)}${(sequence += 1)}`;

const credential = (person: string) =>
	GoogleAuthProvider.credential(JSON.stringify({ sub: person, email: `${person}@example.com`, email_verified: true }));

/** Another install signed in to the same Google account: the link site, or a second device. */
export async function otherDevice(person: string) {
	const app = initializeApp(config, `other-${person}-${(sequence += 1)}`);
	const auth = getAuth(app);
	connectAuthEmulator(auth, `http://${HOST}:9099`, { disableWarnings: true });
	const db = getFirestore(app);
	connectFirestoreEmulator(db, HOST, 8085);
	const functions = getFunctions(app, REGION);
	connectFunctionsEmulator(functions, HOST, 5001);
	const uid = (await signInWithCredential(auth, credential(person))).user.uid;
	const logs = () => collection(db, 'users', uid, 'logs');
	return {
		uid,
		authorize: (code: string) => httpsCallable(functions, 'authorizeHandoffCode')({ code }),
		log: async (timestamp = new Date()) => (await addDoc(logs(), { timestamp, intervalSincePrevious: null })).id,
		remove: (id: string) => deleteDoc(doc(db, 'users', uid, 'logs', id)),
		count: async () => (await getDocs(logs())).size,
		userDoc: async () => (await getDoc(doc(db, 'users', uid))).data(),
		setUser: (data: object) => setDoc(doc(db, 'users', uid), data, { merge: true }),
		wipe: async () => {
			for (const entry of (await getDocs(logs())).docs) await deleteDoc(entry.ref);
			await deleteDoc(doc(db, 'users', uid));
		},
	};
}

/** The whole real sign-in: code, link site authorizes, WebView exchanges, then boots in Google mode. */
export async function signIn(phone: Phone, person: string) {
	const link = await otherDevice(person);
	// As in the app: the first start ends on onboarding.
	await phone.startBootstrap();
	await phone.runGoogleHandoff('42', {
		onCode: (code) => void link.authorize(code),
		pollIntervalMs: 100,
	});
	await phone.completeOnboarding('google');
	return link;
}

export const until = (check: () => void) => vi.waitFor(check, { timeout: 6000, interval: 50 });
