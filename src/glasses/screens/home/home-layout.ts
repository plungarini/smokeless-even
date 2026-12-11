import { LABEL_COLUMN, LEFT, columns, headerIcon, imageBox, rootLayout, textBox, topLine } from '../shared';

export const COUNT_SIZE = { width: LEFT.width, height: 144 };
export const PIPS_SIZE = { width: LEFT.width, height: 20 };

export const HOME_LAYOUT = rootLayout(
	'home',
	// `state` is empty except for the moments after a tap: logging, logged or failed.
	[topLine(1, 244), ...columns(2, 3, 68, 7), textBox(4, 'state', [LABEL_COLUMN.x, 16, 256, 36])],
	[
		// The number ends at y 203 whatever its length; the squares start at 242, level with "Usual".
		imageBox(5, 'count', [LEFT.x, 59, COUNT_SIZE.width, COUNT_SIZE.height]),
		imageBox(6, 'pips', [LEFT.x, 240, PIPS_SIZE.width, PIPS_SIZE.height]),
		headerIcon(7),
	],
);
