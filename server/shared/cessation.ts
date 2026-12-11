/** "Best today" and "best ever" smoke-free stretches, one rule for the phone, the glasses and the widget. */
export interface CessationInput {
	/** Seconds since the last smoke, or null when nothing was ever logged. */
	sinceLastSeconds: number | null;
	lastSmokeWasToday: boolean;
	/** The stored longest stretch of today; 0 when the stored value belongs to another day. */
	storedTodaySeconds: number;
	storedEverSeconds: number;
}

export interface Cessation {
	todaySeconds: number;
	everSeconds: number;
}

export function computeCessation(input: CessationInput): Cessation {
	const since = Math.max(0, input.sinceLastSeconds ?? 0);
	return {
		// Without a smoke today, the running stretch is today's best on its own.
		todaySeconds: input.lastSmokeWasToday ? Math.max(input.storedTodaySeconds, since) : since,
		everSeconds: Math.max(input.storedEverSeconds, since),
	};
}
