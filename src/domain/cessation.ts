import { computeCessation, type Cessation } from '../../server/shared';
import { toDayKey } from '../lib/time';
import type { UserDocument } from './types';

/** "Best today" and "best ever" from the user document and the running stretch. */
export function selectCessation(userDocument: UserDocument | null, lastSmokeAt: Date | null, now: Date): Cessation {
	const today = toDayKey(now);
	const stored = userDocument?.todayMaxCessation;
	return computeCessation({
		sinceLastSeconds: lastSmokeAt ? Math.max(0, Math.floor((now.getTime() - lastSmokeAt.getTime()) / 1000)) : null,
		lastSmokeWasToday: lastSmokeAt !== null && toDayKey(lastSmokeAt) === today,
		storedTodaySeconds: stored?.lastUpdated && toDayKey(stored.lastUpdated) === today ? stored.value : 0,
		storedEverSeconds: userDocument?.longestEverCessation ?? 0,
	});
}
