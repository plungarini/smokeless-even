/** Reads the values the phone mirrored. Anything missing or malformed falls back to a safe default. */
export interface WidgetValues {
	tz: number;
	day: string;
	count: number;
	/** Epoch ms of the last smoke, or null. */
	last: number | null;
	avg: number;
	todayMax: number;
	ever: number;
	/** Seven daily counts ending at `day`. */
	week: number[];
}

const WEEK_DAYS = 7;
const MAX_COUNT = 9999;

const whole = (value: string | null, max: number): number | null => {
	if (!value || !/^\d{1,15}$/.test(value)) return null;
	return Math.min(max, Number(value));
};

const parseTz = (value: string | null): number => {
	const n = Number(value);
	return value && Number.isInteger(n) && Math.abs(n) <= 14 * 60 ? n : 0;
};

function isDayKey(value: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const parsed = Date.parse(`${value}T00:00:00Z`);
	return !Number.isNaN(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}

function parseWeek(value: string | null): number[] {
	const days = (value ?? '').split(',').slice(-WEEK_DAYS).map((part) => whole(part, MAX_COUNT) ?? 0);
	return [...Array<number>(WEEK_DAYS - days.length).fill(0), ...days];
}

/** Null when there is nothing to show: the phone has not mirrored a day and a count. */
export function parseValues(params: URLSearchParams, now: number): WidgetValues | null {
	const day = params.get('day') ?? '';
	const count = whole(params.get('count'), MAX_COUNT);
	if (!isDayKey(day) || count === null) return null;
	const last = whole(params.get('last'), Number.MAX_SAFE_INTEGER);
	const avg = Number(params.get('avg'));
	return {
		tz: parseTz(params.get('tz')),
		day,
		count,
		last: last !== null && last > 0 && last <= now + 5 * 60_000 ? last : null,
		avg: Number.isFinite(avg) && avg > 0 ? Math.min(MAX_COUNT, avg) : 0,
		todayMax: whole(params.get('todayMax'), 1e9) ?? 0,
		ever: whole(params.get('ever'), 1e9) ?? 0,
		week: parseWeek(params.get('week')),
	};
}
