import { dotNumberInk, drawDotNumber, fitDotSize } from './big-digits';
import { Raster } from './raster';

/**
 * The big dot-matrix count in the top left `width` x `height` of the raster: centred across it and standing on
 * its bottom edge, so whatever sits under it is always at the same distance.
 */
export function drawCount(raster: Raster, count: number, width: number, height: number): void {
	const text = String(Math.max(0, Math.round(count)));
	const size = fitDotSize(text, width, height);
	const ink = dotNumberInk(text, size);
	const left = Math.floor((width - ink.width) / 2) - ink.left;
	drawDotNumber(raster, text, left, height - (7 * size.pitch - (size.pitch - size.dot)), size);
}

export function countRaster(count: number, width: number, height: number): Raster {
	const raster = new Raster(width, height);
	drawCount(raster, count, width, height);
	return raster;
}
