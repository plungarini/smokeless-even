import { describe, expect, it } from 'vitest';
import manifest from '../app.json';

/**
 * Every origin the WebView can reach. A missing one breaks sign-in or sync with no clear error.
 * Only fetch/XHR/WebSocket targets belong here (stylesheets, fonts and image probes do not).
 * The Dashboard widget is fetched by the Even app natively, so its worker origin is not listed here.
 */
const REACHABLE = [
	'https://firestore.googleapis.com',
	'https://identitytoolkit.googleapis.com', // custom-token sign-in
	'https://securetoken.googleapis.com', // hourly token refresh
	'https://europe-west1-smokeless-eu.cloudfunctions.net',
];

describe('network whitelist', () => {
	it('pins exactly the fetch/XHR/WebSocket origins', () => {
		const network = manifest.permissions.find((permission) => permission.name === 'network');
		expect(network?.whitelist).toEqual(REACHABLE);
	});
});
