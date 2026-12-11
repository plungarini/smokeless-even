import { formatShortDuration } from '../../../../server/shared';
import { countRaster, timelineRaster } from '../../../../server/shared/art';
import { computeWeightedIntervalForDay } from '../../../domain/calculations';
import type { SmokeLogEntry } from '../../../domain/types';
import { diffCalendarDays, parseDayKey } from '../../../lib/time';
import { imageSpec } from '../../images';
import type { HudContents } from '../../types';
import { clockTime, columnContents, dayAndMonth, headerImage, weekday } from '../shared';
import { DAY_COUNT_SIZE, TIMELINE_SIZE } from './history-layout';

export interface HistoryInput {
	now: Date;
	dayKey: string;
	/** The selected day's smokes, in any order. */
	entries: SmokeLogEntry[];
}

export function buildHistoryContents({ now, dayKey, entries }: HistoryInput): HudContents {
	const day = parseDayKey(dayKey);
	const times = entries.map((entry) => entry.timestamp).sort((a, b) => a.getTime() - b.getTime());
	const gaps = times.slice(1).map((time, i) => time.getTime() - times[i]!.getTime());
	const average = computeWeightedIntervalForDay(entries);
	const minutes = times.map((time) => time.getHours() * 60 + time.getMinutes());
	const year = day.getFullYear() === now.getFullYear() ? '' : ` ${day.getFullYear()}`;
	const gap = (ms: number | null) => (ms === null ? '--' : formatShortDuration(ms / 1000));

	return {
		textContents: {
			shield: ' ',
			top: `History · ${weekday(day)} ${dayAndMonth(day)}${year} · ${ageLabel(diffCalendarDays(now, day))}`,
			...columnContents(
				[
					['First', times.length ? clockTime(times[0]!) : '--'],
					['Last', times.length ? clockTime(times[times.length - 1]!) : '--'],
				],
				[
					['Avg gap', gap(average)],
					['Longest gap', gap(gaps.length ? Math.max(...gaps) : null)],
				],
			),
		},
		images: {
			count: imageSpec(countRaster, entries.length, DAY_COUNT_SIZE.width, DAY_COUNT_SIZE.height),
			timelineA: imageSpec(timelineHalf, minutes, 0),
			timelineB: imageSpec(timelineHalf, minutes, 1),
			icon: headerImage(),
		},
	};
}

/** The left or right half of the day's timeline. */
function timelineHalf(minutes: number[], half: 0 | 1) {
	const width = TIMELINE_SIZE.width / 2;
	return timelineRaster(minutes, TIMELINE_SIZE.width, TIMELINE_SIZE.height).slice(half * width, width);
}

function ageLabel(daysAgo: number): string {
	if (daysAgo === 0) return 'Today';
	if (daysAgo === 1) return 'Yesterday';
	return daysAgo > 0 ? `${daysAgo} days ago` : `in ${-daysAgo} days`;
}
