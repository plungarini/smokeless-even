import UPNG from 'upng-js';
import type { Raster } from '../../../server/shared/art';

/** A lossless grey PNG of the raster: level 0 is black (unlit), 15 is full brightness. */
export function encodePng(raster: Raster): Uint8Array {
	const levels = raster.pixels();
	const rgba = new Uint8Array(levels.length * 4);
	levels.forEach((level, i) => {
		const grey = level * 17;
		rgba.set([grey, grey, grey, 255], i * 4);
	});
	return new Uint8Array(UPNG.encode([rgba.buffer], raster.width, raster.height, 0));
}
