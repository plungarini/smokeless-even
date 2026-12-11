import { Raster } from './raster';

const EMPTY_PITCH = 14;
/** Below this a square is no longer readable. */
const MIN_SIDE = 3;
const MIN_HEIGHT = 8;
const MAX_HEIGHT = 16;
const DIVIDER = 6;
/** The squares sit this far down, leaving room for the divider to stick out above them. */
export const PIPS_INSET = 2;

/**
 * Today against the usual day: one square per cigarette, the row spanning the whole width. Usual
 * slots not yet smoked stay faint; the ones over it follow a divider. Without a usual (null) only today's
 * squares show, dimmed.
 */
export function pipsRaster(count: number, usual: number | null, width: number, height: number): Raster {
	const raster = new Raster(width, height);
	const slots = Math.max(count, usual ?? 0);
	if (slots === 0) {
		const empty = Math.max(2, Math.round(width / EMPTY_PITCH));
		spread(width, empty, 5).forEach((x) => raster.rect(x, PIPS_INSET, 5, 5, 3));
		return raster;
	}
	const divider = usual !== null && count > usual ? DIVIDER : 0;
	const room = width - divider;
	const gap = room / slots >= 9 ? 3 : room / slots >= 5 ? 2 : 1;
	const side = Math.floor((room - (slots - 1) * gap) / slots);
	if (side < MIN_SIDE) return meter(raster, count, usual);
	const tall = Math.min(MAX_HEIGHT, height - PIPS_INSET, Math.max(MIN_HEIGHT, side));
	spread(room, slots, side).forEach((x, i) => {
		const over = usual !== null && i >= usual;
		const level = i >= count ? 1 : usual === null ? 4 : 15;
		raster.rect(x + (over ? divider : 0), PIPS_INSET, side, tall, level);
	});
	if (divider) raster.rect(spread(room, slots, side)[usual!]! + DIVIDER / 2 - 2, 0, 2, tall + PIPS_INSET * 2, 7);
	return raster;
}

/** Left edges of `n` squares: the first starts at 0 and the last ends at `span`. */
function spread(span: number, n: number, side: number): number[] {
	if (n === 1) return [0];
	return Array.from({ length: n }, (_, i) => Math.round((i * (span - side)) / (n - 1)));
}

/** Too many to count: a filled bar with a mark at the usual amount. */
function meter(raster: Raster, count: number, usual: number | null): Raster {
	const { width } = raster;
	const total = Math.max(count, usual ?? 0);
	raster.rect(0, PIPS_INSET, width, 8, 1);
	raster.rect(0, PIPS_INSET, Math.round((count / total) * width), 8, usual === null ? 4 : 15);
	if (usual !== null && count > usual) raster.rect((usual / total) * width, 0, 2, 8 + PIPS_INSET * 2, 7);
	return raster;
}
