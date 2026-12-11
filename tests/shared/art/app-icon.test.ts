import { describe, expect, it } from 'vitest';
import { APP_ICON, appIconRaster } from '../../../server/shared/art';
import { svgCells } from '../../support/app-icon';

/** The lit pixels as `x,y`, relative to the first lit column and row. */
function litPixels(width: number, height: number): string[] {
	const pixels = appIconRaster(width, height).pixels();
	const lit = [...pixels.keys()].filter((i) => pixels[i]).map((i) => [i % width, Math.floor(i / width)] as const);
	const left = Math.min(...lit.map(([x]) => x));
	const top = Math.min(...lit.map(([, y]) => y));
	return lit.map(([x, y]) => `${x - left},${y - top}`).sort();
}

describe('app icon art', () => {
	it.each([1, 3, 5, 6])('is exactly the rectangles of icon.svg at %ix, without its empty margin', (scale) => {
		const cells = svgCells().map((cell) => cell.split(',').map(Number) as [number, number]);
		const left = Math.min(...cells.map(([x]) => x));
		const top = Math.min(...cells.map(([, y]) => y));
		const expected = cells.flatMap(([x, y]) =>
			Array.from(
				{ length: scale * scale },
				(_, i) => `${(x - left) * scale + (i % scale)},${(y - top) * scale + Math.floor(i / scale)}`,
			),
		);
		expect(litPixels(APP_ICON.width * scale, APP_ICON.height * scale)).toEqual(expected.sort());
	});
});
