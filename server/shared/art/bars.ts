import { Raster } from './raster';
import { drawTinyText, TINY_ROWS, tinyTextWidth } from './tiny-text';

export interface Bar {
	label: string;
	count: number;
	current: boolean;
}

const SCALE = 3;
const GAP = 4;

/**
 * Bar chart with, per `values` and `labels`, each count above its bar and its label below. Without labels the
 * bars stand on the bottom edge. The current bucket is bright.
 */
export function barsRaster(bars: Bar[], width: number, height: number, values = true, labels = true): Raster {
	const raster = new Raster(width, height);
	if (bars.length === 0) return raster;
	const slot = Math.floor(width / bars.length);
	const barWidth = Math.max(4, Math.min(36, slot - (values ? 8 : 4)));
	const text = TINY_ROWS * SCALE;
	const baseline = labels ? height - text - GAP : height;
	const tallest = values ? baseline - text - GAP : baseline;
	const max = Math.max(1, ...bars.map((bar) => bar.count));
	// The first and last bar reach the edges, in line with whatever else spans the same zone.
	const step = bars.length > 1 ? (width - barWidth) / (bars.length - 1) : 0;

	bars.forEach((bar, index) => {
		const centre = bars.length > 1 ? barWidth / 2 + index * step : width / 2;
		// The brightness curve is steep: other bars need a very low level to read as dimmer.
		const level = bar.current ? 15 : 3;
		const textLevel = bar.current ? 15 : 9;
		const size = bar.count > 0 ? Math.max(3, Math.round((bar.count / max) * tallest)) : 1;
		raster.rect(Math.round(centre - barWidth / 2), baseline - size, barWidth, size, bar.count > 0 ? level : 2);
		if (values) centred(raster, String(bar.count), centre, baseline - size - GAP - text, slot, textLevel);
		if (labels) centred(raster, bar.label, centre, height - text, slot, textLevel);
	});
	return raster;
}

/** Centres tiny text on `centre`, in the largest size that fits its slot (small widget images need 1). */
function centred(raster: Raster, value: string, centre: number, y: number, slot: number, level: number): void {
	let scale = SCALE;
	while (scale > 1 && tinyTextWidth(value, scale) >= slot) scale -= 1;
	drawTinyText(raster, value, centre - tinyTextWidth(value, scale) / 2, y, scale, level);
}
