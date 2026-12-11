import type { Raster } from '../../shared/art';

const LEVELS = 16;
const HEADER = 14 + 40 + LEVELS * 4;

/** An 8 bit BMP with a 16 grey palette, as base64: what the widget response carries for an image container. */
export function encodeBmp(raster: Raster): string {
	const { width, height } = raster;
	const stride = Math.ceil(width / 4) * 4;
	const out = new Uint8Array(HEADER + stride * height);
	const view = new DataView(out.buffer);
	out.set([0x42, 0x4d]);
	view.setUint32(2, out.length, true);
	view.setUint32(10, HEADER, true);
	view.setUint32(14, 40, true);
	view.setInt32(18, width, true);
	view.setInt32(22, height, true);
	view.setUint16(26, 1, true);
	view.setUint16(28, 8, true);
	view.setUint32(34, stride * height, true);
	view.setUint32(46, LEVELS, true);
	for (let i = 0; i < LEVELS; i++) out.fill(Math.round((i * 255) / (LEVELS - 1)), 54 + i * 4, 57 + i * 4);
	const pixels = raster.pixels();
	for (let y = 0; y < height; y++) out.set(pixels.subarray((height - 1 - y) * width, (height - y) * width), HEADER + y * stride);
	return toBase64(out);
}

function toBase64(bytes: Uint8Array): string {
	let text = '';
	for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(text);
}
