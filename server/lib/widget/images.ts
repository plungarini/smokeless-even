/** The widget's pictures, drawn with the same art as the glasses HUD. */
import { Raster, appIconRaster, barsRaster, drawCount, drawDotNumber, type Bar } from '../../shared/art';
import { encodeBmp } from './bmp';

/**
 * The four image containers of both views (an image holds at most 100 x 100): the header's app icon, the
 * number, and the week chart across two neighbours.
 */
export const ICON_SIZE = { width: 24, height: 20 };
export const NUMBER_SIZE = { width: 100, height: 61 };
export const CHART_SIZE = { width: 180, height: 100 };

function encode(number: Raster, bars: Bar[]) {
	const week = barsRaster(bars, CHART_SIZE.width, CHART_SIZE.height, false, false);
	const half = CHART_SIZE.width / 2;
	return {
		icon: encodeBmp(appIconRaster(ICON_SIZE.width, ICON_SIZE.height)),
		number: encodeBmp(number),
		weekA: encodeBmp(week.slice(0, half)),
		weekB: encodeBmp(week.slice(half, half)),
	};
}

export function widgetImages(count: number, week: Bar[]) {
	const number = new Raster(NUMBER_SIZE.width, NUMBER_SIZE.height);
	drawCount(number, Math.min(999, count), NUMBER_SIZE.width, NUMBER_SIZE.height);
	return encode(number, week);
}

/** Nothing mirrored yet: dashes for the number and an empty week. */
export function noDataImages() {
	const number = new Raster(NUMBER_SIZE.width, NUMBER_SIZE.height);
	// Two dashes light eleven columns of dots.
	const size = { pitch: 9, dot: 7 };
	const width = 10 * size.pitch + size.dot;
	drawDotNumber(number, '--', Math.floor((NUMBER_SIZE.width - width) / 2), 0, size, 3);
	return encode(number, Array.from({ length: 7 }, () => ({ label: '', count: 0, current: false })));
}
