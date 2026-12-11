import { Raster } from './raster';
import { drawTinyText, TINY_ROWS, tinyTextWidth } from './tiny-text';

const SCALE = 3;
const DAY_MINUTES = 24 * 60;
/** The axis runs the whole width, in line with the other pictures; the end labels shift inwards. */
const MARGIN = 0;
const MARK = 4;
const AXIS = 3;
const TICK = 8;

/** A 24 hour line with one mark per smoke, given as minutes after midnight. */
export function timelineRaster(minutes: number[], width: number, height: number): Raster {
	const raster = new Raster(width, height);
	const text = TINY_ROWS * SCALE;
	const axis = height - text - TICK - 3;
	const span = width - MARGIN * 2;
	const at = (minute: number) => MARGIN + Math.round((Math.min(DAY_MINUTES, Math.max(0, minute)) / DAY_MINUTES) * (span - MARK));

	raster.rect(MARGIN, axis, span, AXIS, 5);
	for (let hour = 0; hour <= 24; hour += 3) {
		const x = at(hour * 60) + MARK / 2;
		raster.rect(x - 1, axis, AXIS, TICK, 7);
		const label = String(hour);
		const half = tinyTextWidth(label, SCALE) / 2;
		const left = Math.min(width - half * 2, Math.max(0, x - half));
		drawTinyText(raster, label, left, height - text, SCALE, 9);
	}
	for (const minute of minutes) raster.rect(at(minute), 0, MARK, axis, 15);
	return raster;
}
