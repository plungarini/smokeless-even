import type { Raster } from './raster';

/** 5 rows per glyph; M and W are wider so they stay readable. */
const GLYPHS: Record<string, string[]> = {
	'0': ['111', '101', '101', '101', '111'],
	'1': ['010', '110', '010', '010', '111'],
	'2': ['111', '001', '111', '100', '111'],
	'3': ['111', '001', '111', '001', '111'],
	'4': ['101', '101', '111', '001', '001'],
	'5': ['111', '100', '111', '001', '111'],
	'6': ['111', '100', '111', '101', '111'],
	'7': ['111', '001', '001', '010', '010'],
	'8': ['111', '101', '111', '101', '111'],
	'9': ['111', '101', '111', '001', '111'],
	A: ['010', '101', '111', '101', '101'],
	B: ['110', '101', '110', '101', '110'],
	C: ['011', '100', '100', '100', '011'],
	D: ['110', '101', '101', '101', '110'],
	E: ['111', '100', '110', '100', '111'],
	F: ['111', '100', '110', '100', '100'],
	G: ['011', '100', '101', '101', '011'],
	H: ['101', '101', '111', '101', '101'],
	J: ['001', '001', '001', '101', '010'],
	L: ['100', '100', '100', '100', '111'],
	M: ['10001', '11011', '10101', '10001', '10001'],
	N: ['1001', '1101', '1011', '1001', '1001'],
	O: ['010', '101', '101', '101', '010'],
	P: ['110', '101', '110', '100', '100'],
	R: ['110', '101', '110', '101', '101'],
	S: ['011', '100', '010', '001', '110'],
	T: ['111', '010', '010', '010', '010'],
	U: ['101', '101', '101', '101', '111'],
	V: ['101', '101', '101', '101', '010'],
	W: ['10001', '10001', '10101', '11011', '10001'],
	Y: ['101', '101', '010', '010', '010'],
};

export const TINY_ROWS = 5;

const known = (text: string) => [...text.toUpperCase()].map((char) => GLYPHS[char]).filter((glyph) => glyph !== undefined);

/** Width in pixels at the given pixel scale, one column between glyphs. */
export function tinyTextWidth(text: string, scale: number): number {
	const columns = known(text).reduce((sum, glyph) => sum + glyph[0]!.length + 1, 0);
	return Math.max(0, columns - 1) * scale;
}

export function drawTinyText(raster: Raster, text: string, x: number, y: number, scale: number, level = 15): void {
	let left = Math.round(x);
	for (const glyph of known(text)) {
		glyph.forEach((bits, row) => {
			[...bits].forEach((bit, col) => {
				if (bit === '1') raster.rect(left + col * scale, y + row * scale, scale, scale, level);
			});
		});
		left += (glyph[0]!.length + 1) * scale;
	}
}
