import { LEFT, columns, headerIcon, imageBox, rootLayout, topLine } from '../shared';

export const DAY_COUNT_SIZE = { width: LEFT.width, height: 129 };
/** The day's timeline runs the whole width, across two neighbouring images. */
export const TIMELINE_SIZE = { width: 536, height: 64 };
const HALF = TIMELINE_SIZE.width / 2;

export const HISTORY_LAYOUT = rootLayout(
	'history',
	[topLine(1), ...columns(2, 3, 62, 5)],
	[
		imageBox(4, 'count', [LEFT.x, 70, DAY_COUNT_SIZE.width, DAY_COUNT_SIZE.height]),
		imageBox(5, 'timelineA', [LEFT.x, 220, HALF, TIMELINE_SIZE.height]),
		imageBox(6, 'timelineB', [LEFT.x + HALF, 220, HALF, TIMELINE_SIZE.height]),
		headerIcon(7),
	],
);
