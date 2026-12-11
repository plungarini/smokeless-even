import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureCanonicalUserData } from '../../src/services/firestore';

// Firestore is fully replaced: nothing here can reach a real project.
const db = vi.hoisted(() => ({ existing: undefined as Record<string, unknown> | undefined, writes: [] as object[] }));

vi.mock('../../src/lib/firebase', () => ({ getFirebaseDb: () => ({}) }));
vi.mock('firebase/firestore', () => ({
	doc: () => ({}),
	getDoc: async () => ({ data: () => db.existing }),
	setDoc: async (_ref: unknown, data: object) => void db.writes.push(data),
	serverTimestamp: () => 'now',
}));

const even = { uid: '42', name: 'Test', avatar: '', country: 'IT' };

describe('ensureCanonicalUserData', () => {
	beforeEach(() => {
		db.writes.length = 0;
	});

	it('sets the creation date and preferences of a new account', async () => {
		db.existing = undefined;
		await ensureCanonicalUserData('fb', even);
		expect(db.writes[0]).toMatchObject({ createdAt: 'now', preferences: { weekStart: 'Monday' } });
	});

	it('leaves them alone on later boots, and never blanks the Google provider', async () => {
		db.existing = { createdAt: 'then', preferences: { weekStart: 'Sunday' } };
		await ensureCanonicalUserData('fb', even);
		expect(db.writes[0]).not.toHaveProperty('createdAt');
		expect(db.writes[0]).not.toHaveProperty('preferences');
		expect(db.writes[0]).not.toHaveProperty('providers.google');
	});

	it('fills in only the field that is missing', async () => {
		db.existing = { preferences: { weekStart: 'Sunday' } };
		await ensureCanonicalUserData('fb', even);
		expect(db.writes[0]).toHaveProperty('createdAt', 'now');
		expect(db.writes[0]).not.toHaveProperty('preferences');
	});
});
