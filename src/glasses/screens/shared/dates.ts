import { wallClockTime, wallDayAndMonth, wallWeekday } from '../../../../server/shared';

/** The phone's local time as the "wall" date the shared wording works with. */
export const localWall = (date: Date) =>
	new Date(
		Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds()),
	);

export const clockTime = (date: Date) => wallClockTime(localWall(date));
export const weekday = (date: Date) => wallWeekday(localWall(date));
export const dayAndMonth = (date: Date) => wallDayAndMonth(localWall(date));
