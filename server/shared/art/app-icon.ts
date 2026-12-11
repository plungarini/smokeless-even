import { Raster } from './raster';

/**
 * The app icon, public/icon.svg, as its own rectangles on its 24 x 24 grid: [x, y, width, height].
 * A test keeps them equal to the file. Only ever scaled by whole numbers, so every edge stays exact.
 */
const RECTS: Array<[number, number, number, number]> = [
	[15, 1, 2, 2],
	[11, 3, 2, 2],
	[15, 6, 2, 2],
	[18, 8, 2, 2],
	[0, 12, 20, 4],
	[21, 12, 3, 4],
];

/** The drawn part of the grid, without the empty margin above and below. */
export const APP_ICON = { width: 24, height: 15 };
const TOP = 1;

/** Draws the icon with its drawn part's top left corner at (x, y). */
export function drawAppIcon(raster: Raster, x: number, y: number, scale: number, level = 15): void {
	for (const [left, top, width, height] of RECTS) {
		raster.rect(x + left * scale, y + (top - TOP) * scale, width * scale, height * scale, level);
	}
}

/** The icon alone, at the largest whole scale that fits, centred. */
export function appIconRaster(width: number, height: number): Raster {
	const raster = new Raster(width, height);
	const scale = Math.floor(Math.min(width / APP_ICON.width, height / APP_ICON.height));
	const left = Math.floor((width - APP_ICON.width * scale) / 2);
	drawAppIcon(raster, left, Math.floor((height - APP_ICON.height * scale) / 2), scale);
	return raster;
}
