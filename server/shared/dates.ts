/**
 * Date wording shared by the glasses HUD and the widget. A "wall" Date is one whose UTC fields hold the
 * user's local time, so the phone (local time) and the Worker (offset in minutes) format it the same way.
 */
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 24 * 60 * 60 * 1000;

const pad = (value: number) => String(value).padStart(2, '0');

export const wallAt = (epochMs: number, offsetMinutesEast: number) => new Date(epochMs + offsetMinutesEast * 60_000);

export const wallDayKey = (wall: Date) => wall.toISOString().slice(0, 10);
export const wallClockTime = (wall: Date) => `${pad(wall.getUTCHours())}:${pad(wall.getUTCMinutes())}`;
export const wallWeekday = (wall: Date) => DAYS[wall.getUTCDay()]!;
export const wallDayAndMonth = (wall: Date) => `${wall.getUTCDate()} ${MONTHS[wall.getUTCMonth()]!}`;

/** "12:18" today, "Tue 12:18" within the last days, "3 Sep" before that. */
export function lastSmokeLabel(at: Date | null, now: Date): string {
	if (!at) return 'None yet';
	if (wallDayKey(at) === wallDayKey(now)) return wallClockTime(at);
	const recent = now.getTime() - at.getTime() < 6 * DAY_MS;
	return recent ? `${wallWeekday(at)} ${wallClockTime(at)}` : wallDayAndMonth(at);
}
