import { describe, expect, it } from 'vitest';
import { selectCessation } from '../../src/domain/cessation';
import type { UserDocument } from '../../src/domain/types';

const now = new Date(2026, 11, 10, 14, 0);
const doc = (lastUpdated: Date): UserDocument =>
	({ longestEverCessation: 100_000, todayMaxCessation: { value: 20_000, lastUpdated } }) as UserDocument;

describe('selectCessation', () => {
	it('reads today’s stored best only when it was written today', () => {
		const last = new Date(2026, 11, 10, 13, 0);
		expect(selectCessation(doc(new Date(2026, 11, 10, 9)), last, now).todaySeconds).toBe(20_000);
		expect(selectCessation(doc(new Date(2026, 11, 9, 9)), last, now).todaySeconds).toBe(3_600);
	});

	it('keeps the stored best ever until the running stretch beats it', () => {
		expect(selectCessation(doc(now), new Date(2026, 11, 10, 13), now).everSeconds).toBe(100_000);
		expect(selectCessation(null, new Date(2026, 11, 8, 14), now)).toEqual({ todaySeconds: 172_800, everSeconds: 172_800 });
	});
});
