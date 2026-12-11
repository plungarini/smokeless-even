import { formatShortDuration } from '../../../../server/shared';
import { barsRaster, type Bar } from '../../../../server/shared/art';
import type { HudStatsPeriod } from '../../../domain/types';
import { imageSpec } from '../../images';
import type { HudContents } from '../../types';
import { columnContents, headerImage } from '../shared';
import { CHART_SIZE } from './stats-layout';

export interface StatsInput {
	period: HudStatsPeriod;
	totalSmoked: number;
	perDay: number;
	intervalMinutes: number | null;
	series: Bar[];
}

export function buildStatsContents(input: StatsInput): HudContents {
	const { period, totalSmoked, intervalMinutes } = input;

	return {
		textContents: {
			shield: ' ',
			top: `Stats · ${period[0]!.toUpperCase()}${period.slice(1)}`,
			...columnContents(
				[['Total', String(totalSmoked)]],
				[['Per day', String(Math.round(input.perDay))]],
				[['Avg gap', intervalMinutes === null ? '--' : formatShortDuration(intervalMinutes * 60)]],
			),
		},
		images: { chart: imageSpec(barsRaster, input.series, CHART_SIZE.width, CHART_SIZE.height), icon: headerImage() },
	};
}

/** The year view shows a six month window that ends at the current month (from July on). */
export function seriesWindow<T>(series: T[], period: HudStatsPeriod, month: number): T[] {
	if (period !== 'year') return series;
	const start = month <= 5 ? 0 : month - 5;
	return series.slice(start, start + 6);
}
