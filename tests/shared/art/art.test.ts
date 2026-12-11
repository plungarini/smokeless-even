import { describe, expect, it } from 'vitest';
import {
	Raster,
	barsRaster,
	countRaster,
	dotNumberSize,
	fitDotSize,
	pipsRaster,
	timelineRaster,
	tinyTextWidth,
} from '../../../server/shared/art';

const lit = (raster: Raster) => raster.pixels().filter((level) => level > 0).length;
const column = (raster: Raster, x: number) =>
	Array.from({ length: raster.height }, (_, y) => raster.pixels()[y * raster.width + x]!);

/** The box around the lit pixels. */
function bounds(raster: Raster) {
	const at = [...raster.pixels().entries()].filter(([, level]) => level > 0).map(([i]) => i);
	const xs = at.map((i) => i % raster.width);
	const ys = at.map((i) => Math.floor(i / raster.width));
	return { left: Math.min(...xs), right: Math.max(...xs) + 1, bottom: Math.max(...ys) + 1 };
}

describe('raster', () => {
	it('keeps levels in 0..15 and ignores anything outside', () => {
		const raster = new Raster(4, 4);
		raster.rect(-2, -2, 10, 10, 99);
		expect([...raster.pixels()]).toEqual(Array(16).fill(15));
	});
});

describe('big count', () => {
	it('is about 90 px tall for two digits', () => {
		const size = fitDotSize('17', 180, 96);
		expect(size).toEqual({ pitch: 13, dot: 10 });
		expect(dotNumberSize('17', size).height).toBe(88);
	});

	it('shrinks so that longer numbers still fit', () => {
		for (const count of [0, 8, 17, 188, 999, 12_345]) {
			const text = String(count);
			const size = fitDotSize(text, 180, 96);
			expect(dotNumberSize(text, size).width).toBeLessThanOrEqual(180);
			expect(lit(countRaster(count, 232, 96))).toBeGreaterThan(100);
		}
	});

	it('keeps square dots at one proportion however many digits there are', () => {
		for (const [width, height] of [[256, 144], [200, 74]] as const) {
			for (const count of ['7', '17', '188']) {
				const { pitch, dot } = fitDotSize(count, width, height);
				expect(dot / pitch, count).toBeGreaterThan(0.72);
				expect(dot / pitch, count).toBeLessThan(0.8);
				expect(dotNumberSize(count, { pitch, dot }).height, count).toBeGreaterThanOrEqual(74);
			}
		}
	});

	it('draws the number alone, centred across the box and standing on its bottom edge', () => {
		for (const count of [1, 9, 12, 128]) {
			const box = bounds(countRaster(count, 256, 144));
			expect(box.bottom, String(count)).toBe(144);
			// A lone "1" is centred by its cell, one column wider than its ink on the right.
			if (count !== 1) expect(Math.abs(box.left - (256 - box.right)), String(count)).toBeLessThanOrEqual(1);
		}
	});

	it('draws separate dots, not solid strokes', () => {
		const raster = countRaster(1, 200, 100);
		const size = fitDotSize('1', 200, 100);
		// The middle column of the glyph is lit in all seven rows.
		const levels = column(raster, bounds(raster).left + size.pitch + 1);
		const starts = levels.filter((level, y) => level > 0 && (levels[y - 1] ?? 0) === 0);
		expect(starts.length).toBe(7);
	});
});

describe('pips', () => {
	it('lights one square per smoke and keeps the rest of the usual faint', () => {
		const levels = pipsRaster(2, 5, 232, 20).pixels();
		expect(levels.includes(15)).toBe(true);
		expect(levels.includes(1)).toBe(true);
	});

	it('handles none, no usual and very large numbers', () => {
		for (const [count, usual] of [[0, null], [0, 12], [4, null], [30, 12], [900, 400]] as const) {
			expect(lit(pipsRaster(count, usual, 232, 20))).toBeGreaterThan(0);
		}
	});

	it.each([[1, 12], [9, 12], [10, null], [15, 12], [128, 12], [0, 12], [0, null], [1, null], [1, 1]] as const)(
		'spans the whole width with %i smoked and %s usual',
		(count, usual) => {
			const box = bounds(pipsRaster(count, usual, 256, 20));
			expect([box.left, box.right]).toEqual([0, 256]);
		},
	);
});

describe('bars, timeline and tiny text', () => {
	it('draws the current bar brighter and survives empty data', () => {
		const levels = barsRaster([{ label: 'Mo', count: 3, current: true }, { label: 'Tu', count: 0, current: false }], 248, 144).pixels();
		expect(levels.includes(15)).toBe(true);
		expect(lit(barsRaster([], 248, 144))).toBe(0);
	});

	it('keeps bar labels apart in a 100 px widget image', () => {
		const bars = Array.from({ length: 7 }, () => ({ label: 'MO', count: 0, current: false }));
		const raster = barsRaster(bars, 100, 100);
		const labelRow = raster.pixels().slice(99 * 100, 100 * 100);
		const gaps = Array.from({ length: 6 }, (_, i) => labelRow[1 + (i + 1) * 14 - 1]);
		expect(gaps).toEqual(Array(6).fill(0));
	});

	it('marks smokes at the ends of the day inside the canvas', () => {
		const raster = timelineRaster([0, 1439], 248, 44);
		expect(column(raster, 0)[0]).toBe(15);
		expect(lit(raster)).toBeGreaterThan(lit(timelineRaster([], 248, 44)));
	});

	it('measures tiny text', () => {
		expect(tinyTextWidth('MO', 2)).toBe(18);
	});
});
