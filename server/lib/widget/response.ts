/** Text and pictures for one widget poll. Pure, so it is unit tested. */
import { computeCessation, formatShortDuration, lastSmokeLabel, usualFrom, wallAt, wallDayKey, wallWeekday } from '../../shared';
import type { Bar } from '../../shared/art';
import { noDataImages, widgetImages } from './images';
import { parseValues, type WidgetValues } from './params';
import { dayRow, usualBar } from './text-rows';

const DAY_MS = 24 * 60 * 60 * 1000;
// Three groups with a blank line between them, as on the HUD home.
const LABELS = 'Smoke-free\nLast\n \nBest today\nBest ever\n \nUsual';

/** From 100 days on, the hours no longer matter and would not fit a narrow line. */
const short = (duration: string) => duration.replace(/^(\d{3,}d) .*/, '$1');

/**
 * The text of both views. Expanded lists every number in two columns (`labels`, `values`). Card is too narrow
 * for that beside the chart: it stacks smoke-free, the two bests together, then the usual.
 */
function texts(since: string, last: string, today: string, ever: string, usual: string) {
	return {
		labels: LABELS,
		values: [since, last, ' ', today, ever, ' ', usual].join('\n'),
		sinceLabel: 'Smoke-free',
		since,
		bestLabel: 'Best',
		best: `Today ${short(today)}\nEver ${short(ever)}`,
		usual: `Usual ${usual.replace(/^(\d{4,})\/day$/, '$1')}`,
	};
}

/** The seven days ending today. */
function weekBars(counts: number[], today: Date): Bar[] {
	return counts.map((count, i) => ({
		label: wallWeekday(new Date(today.getTime() - (6 - i) * DAY_MS))[0]!,
		count,
		current: i === 6,
	}));
}

/** Moves the mirrored values to today: after midnight the count restarts and the week shifts. */
function rollOver(values: WidgetValues, now: number) {
	const today = wallDayKey(wallAt(now, values.tz));
	const passed = Math.max(0, Math.round((Date.parse(today) - Date.parse(values.day)) / DAY_MS));
	if (passed === 0) {
		const week = [...values.week.slice(0, 6), values.count];
		return { today: values.day, count: values.count, week, todayMax: values.todayMax };
	}
	const week = [...values.week, ...Array<number>(Math.min(7, passed)).fill(0)].slice(-7);
	return { today, count: 0, week, todayMax: 0 };
}

/** Before the phone has mirrored anything: the same screen with every number unknown. */
export const emptyData = () => ({
	top: 'Open Smokeless',
	...texts('--', '--', '--', '--', '--'),
	bar: usualBar(0, null),
	days: ' ',
	...noDataImages(),
});

export function widgetData(params: URLSearchParams, now: number) {
	const values = parseValues(params, now);
	if (!values) return emptyData();

	const { today, count, week, todayMax } = rollOver(values, now);
	const nowWall = wallAt(now, values.tz);
	const todayWall = new Date(`${today}T00:00:00Z`);
	const lastWall = values.last === null ? null : wallAt(values.last, values.tz);
	const since = values.last === null ? null : Math.max(0, Math.floor((now - values.last) / 1000));
	const best = computeCessation({
		sinceLastSeconds: since,
		lastSmokeWasToday: lastWall !== null && wallDayKey(lastWall) === today,
		storedTodaySeconds: todayMax,
		storedEverSeconds: values.ever,
	});
	const usual = usualFrom(values.avg);
	const duration = (seconds: number | null) => (seconds === null ? '--' : formatShortDuration(seconds));
	const known = since !== null;

	const bars = weekBars(week, todayWall);

	return {
		top: `Today · ${wallWeekday(todayWall)} ${todayWall.getUTCDate()} · ${week.reduce((a, b) => a + b, 0)} in 7 days`,
		...texts(
			duration(since),
			lastSmokeLabel(lastWall, nowWall),
			duration(known ? best.todaySeconds : null),
			duration(known || best.everSeconds > 0 ? best.everSeconds : null),
			usual === null ? '--' : `${usual}/day`,
		),
		bar: usualBar(count, usual),
		days: dayRow(bars.map((bar) => bar.label)),
		...widgetImages(count, bars),
	};
}
