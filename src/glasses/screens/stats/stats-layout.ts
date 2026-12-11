import { LEFT, columns, headerIcon, imageBox, rootLayout, topLine } from '../shared';

export const CHART_SIZE = { width: LEFT.width, height: 144 };

export const STATS_LAYOUT = rootLayout(
	'stats',
	[topLine(1), ...columns(2, 3, 100, 5)],
	[imageBox(4, 'chart', [LEFT.x, 96, CHART_SIZE.width, CHART_SIZE.height]), headerIcon(5)],
);
