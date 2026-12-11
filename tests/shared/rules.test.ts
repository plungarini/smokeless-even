import { describe, expect, it } from 'vitest';
import { computeCessation, formatClockDuration, formatShortDuration } from '../../server/shared';

describe('durations', () => {
	it('formats compact and clock durations', () => {
		expect([0, 59, 2_700, 11_520, 187_200].map(formatShortDuration)).toEqual(['0m', '0m', '45m', '3h 12m', '2d 4h']);
		expect(formatClockDuration(8_073)).toBe('02:14:33');
		expect(formatClockDuration(-5)).toBe('00:00:00');
	});
});

describe('cessation', () => {
	const base = { sinceLastSeconds: 600, lastSmokeWasToday: true, storedTodaySeconds: 900, storedEverSeconds: 500 };

	it('takes the longer of the stored and the running stretch', () => {
		expect(computeCessation(base)).toEqual({ todaySeconds: 900, everSeconds: 600 });
	});

	it('uses the running stretch alone when nothing was smoked today', () => {
		expect(computeCessation({ ...base, lastSmokeWasToday: false }).todaySeconds).toBe(600);
	});

	it('is zero for a new user', () => {
		const fresh = { sinceLastSeconds: null, lastSmokeWasToday: false, storedTodaySeconds: 0, storedEverSeconds: 0 };
		expect(computeCessation(fresh)).toEqual({ todaySeconds: 0, everSeconds: 0 });
	});
});
