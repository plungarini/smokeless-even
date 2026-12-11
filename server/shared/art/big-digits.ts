import type { Raster } from './raster';

/** 5x7 dot-matrix digits, one string per row. */
const GLYPHS: Record<string, string[]> = {
	'0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
	'1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
	'2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
	'3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
	'4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
	'5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
	'6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
	'7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
	'8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
	'9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
	'-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
};

/** Pitch is the distance between dots; the dot is the lit square inside it. Dots are always square. */
export interface DotSize {
	pitch: number;
	dot: number;
}

const SIZES: DotSize[] = [
	{ pitch: 19, dot: 15 },
	{ pitch: 17, dot: 13 },
	{ pitch: 16, dot: 12 },
	{ pitch: 13, dot: 10 },
	{ pitch: 12, dot: 9 },
	{ pitch: 11, dot: 8 },
	{ pitch: 10, dot: 8 },
	{ pitch: 9, dot: 7 },
	{ pitch: 7, dot: 5 },
	{ pitch: 6, dot: 4 },
	{ pitch: 5, dot: 4 },
	{ pitch: 3, dot: 2 },
];

/** Digits are five columns wide with one empty column between them. */
export function dotNumberSize(text: string, { pitch, dot }: DotSize): { width: number; height: number } {
	const gap = pitch - dot;
	return { width: text.length * 6 * pitch - pitch - gap, height: 7 * pitch - gap };
}

/** The largest dot size at which the number fits the box. */
export function fitDotSize(text: string, maxWidth: number, maxHeight: number): DotSize {
	const fits = (size: DotSize) => {
		const { width, height } = dotNumberSize(text, size);
		return width <= maxWidth && height <= maxHeight;
	};
	return SIZES.find(fits) ?? SIZES[SIZES.length - 1]!;
}

/**
 * The columns of dot matrix a number really lights, so it can be centred by what is seen. A lone digit
 * keeps its whole cell, so the count does not jump sideways between 1 and 2.
 */
export function dotNumberInk(text: string, { pitch, dot }: DotSize): { left: number; width: number } {
	const lit = [...text].flatMap((char, index) =>
		(GLYPHS[char] ?? []).flatMap((bits) => [...bits].flatMap((bit, col) => (bit === '1' ? [index * 6 + col] : []))),
	);
	const first = text.length > 1 ? Math.min(...lit) : 0;
	const last = text.length > 1 ? Math.max(...lit) : 4;
	return { left: first * pitch, width: (last - first) * pitch + dot };
}

export function drawDotNumber(raster: Raster, text: string, x: number, y: number, size: DotSize, level = 15): void {
	const { pitch, dot } = size;
	[...text].forEach((char, index) => {
		GLYPHS[char]?.forEach((bits, row) => {
			[...bits].forEach((bit, col) => {
				if (bit !== '1') return;
				raster.rect(x + (index * 6 + col) * pitch, y + row * pitch, dot, dot, level);
			});
		});
	});
}
