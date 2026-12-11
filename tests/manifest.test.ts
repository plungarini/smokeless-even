import { describe, expect, it } from 'vitest';
import manifest from '../app.json';

/** Every origin the WebView can reach. A missing one breaks sign-in or sync with no clear error. */
const REACHABLE = [
	'https://smokeless-even.plungarini.workers.dev', // Dashboard widget
	'https://firestore.googleapis.com',
	'https://identitytoolkit.googleapis.com', // custom-token sign-in
	'https://securetoken.googleapis.com', // hourly token refresh
	'https://europe-west1-smokeless-eu.cloudfunctions.net',
	'https://smokeless-eu.firebaseapp.com', // auth iframe
	'https://apis.google.com', // auth iframe loader
	'https://www.google.com', // Firestore's connectivity probe after a failed request
	'https://fonts.googleapis.com',
	'https://fonts.gstatic.com',
];

describe('network whitelist', () => {
	it('lists every origin the app can call', () => {
		const network = manifest.permissions.find((permission) => permission.name === 'network');
		expect(network?.whitelist).toEqual(expect.arrayContaining(REACHABLE));
	});
});
