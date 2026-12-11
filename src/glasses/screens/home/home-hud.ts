import { pxTruncate } from '@evenrealities/pretext';
import {
	formatClockDuration,
	formatShortDuration,
	lastSmokeLabel,
	usualFrom,
	type Cessation,
} from '../../../../server/shared';
import { countRaster, pipsRaster } from '../../../../server/shared/art';
import { imageSpec } from '../../images';
import type { HudContents } from '../../types';
import { BRIGHT, DIM, clockTime, columnContents, headerImage, localWall, weekday } from '../shared';
import { COUNT_SIZE, PIPS_SIZE } from './home-layout';

export type HomeMode = 'idle' | 'logging' | 'success' | 'error';

export interface HomeInput {
	now: Date;
	todayCount: number;
	lastSmokeAt: Date | null;
	/** Weighted daily average; 0 when there is not enough history. */
	average: number;
	cessation: Cessation;
	mode: HomeMode;
	message: string | null;
	/** Cached numbers, not yet refreshed: taps do nothing and the values are dimmed. */
	syncing?: boolean;
}

export function buildHomeContents(input: HomeInput): HudContents {
	const { now, todayCount, lastSmokeAt, cessation, mode } = input;
	const usual = usualFrom(input.average);
	const smokeFree = lastSmokeAt ? formatClockDuration((now.getTime() - lastSmokeAt.getTime()) / 1000) : '--:--:--';

	return {
		textContents: {
			shield: ' ',
			top: `Today · ${weekday(now)} ${now.getDate()} · ${clockTime(now)}`,
			...columnContents(
				[
					['Smoke-free', smokeFree],
					['Last', lastSmokeLabel(lastSmokeAt && localWall(lastSmokeAt), localWall(now))],
				],
				[
					['Best today', formatShortDuration(cessation.todaySeconds)],
					['Best ever', formatShortDuration(cessation.everSeconds)],
				],
				[['Usual', usual === null ? '--' : `${usual}/day`]],
			),
			state: stateLabel(mode, input.message),
		},
		// Always set, so the brightness comes back once the real numbers are in.
		textColors: { values: input.syncing ? DIM : BRIGHT },
		images: {
			count: imageSpec(countRaster, todayCount, COUNT_SIZE.width, COUNT_SIZE.height),
			pips: imageSpec(pipsRaster, todayCount, usual, PIPS_SIZE.width, PIPS_SIZE.height),
			icon: headerImage(),
		},
	};
}

/** The short-lived answer to a tap; empty the rest of the time. */
function stateLabel(mode: HomeMode, message: string | null): string {
	if (mode === 'logging') return 'Logging...';
	if (mode === 'success') return 'Smoke logged';
	if (mode === 'error') return pxTruncate(message ?? 'Could not log smoke', 240);
	return ' ';
}
