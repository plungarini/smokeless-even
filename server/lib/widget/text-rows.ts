/**
 * The widget's drawings made of text, which leaves the image containers for the number and the chart. Both are
 * as wide as the chart. The glyph widths are the glasses font's, checked by a test against the real table.
 */
import { CHART_SIZE } from './images';

const SQUARE = 20;
export const SEGMENTS = CHART_SIZE.width / SQUARE;
const SPACE = 5;
const LETTERS: Record<string, number> = { S: 12, M: 16, T: 12, W: 16, F: 11 };

/**
 * Today against the usual day, in nine segments: filled up to today's share, hollow for what is left, and
 * hatched past the usual. Without a usual, one segment per smoke.
 */
export function usualBar(count: number, usual: number | null): string {
	const total = usual === null ? SEGMENTS : Math.max(count, usual);
	const share = (part: number) => Math.round((part / total) * SEGMENTS);
	let filled = Math.min(SEGMENTS, count > 0 ? Math.max(1, share(count)) : 0);
	// Full means the usual is reached, not just nearly.
	if (usual !== null && count < usual) filled = Math.min(SEGMENTS - 1, filled);
	if (usual === null || count <= usual) return '■'.repeat(filled) + '□'.repeat(SEGMENTS - filled);
	const within = Math.max(1, Math.min(SEGMENTS - 1, share(usual)));
	return '■'.repeat(within) + '▦'.repeat(SEGMENTS - within);
}

/** The weekday initials, each under its bar: spaces bring every letter as near its bar's centre as they can. */
export function dayRow(initials: string[]): string {
	// Where `barsRaster` puts the seven bars of a chart this wide.
	const bar = Math.floor(CHART_SIZE.width / initials.length) - 4;
	const step = (CHART_SIZE.width - bar) / (initials.length - 1);
	let row = '';
	let at = 0;
	initials.forEach((initial, i) => {
		const width = LETTERS[initial] ?? SPACE;
		const spaces = Math.max(0, Math.round((bar / 2 + i * step - width / 2 - at) / SPACE));
		row += ' '.repeat(spaces) + initial;
		at += spaces * SPACE + width;
	});
	return row;
}
