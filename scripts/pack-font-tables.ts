/**
 * Build step: writes pretext's CJK width table as delta-encoded intervals, expanded again when the
 * module loads. Lossless: every width stays the same (tests/glasses/font-tables.test.ts).
 */

const START = 'const fontData = ';
const END = 'const fonts = fontData.fonts';

/** `gap,length` pairs in base 36, each gap counted from the previous interval's end. */
function encode(intervals: number[][]): string {
	let at = 0;
	return intervals
		.map(([from, to]) => {
			const pair = `${(from - at).toString(36)},${(to - from).toString(36)}`;
			at = to;
			return pair;
		})
		.join(',');
}

/** Sorted codepoints as intervals of neighbours. */
function runs(codepoints: number[]): number[][] {
	const out: number[][] = [];
	for (const cp of codepoints.sort((a, b) => a - b)) {
		const last = out[out.length - 1];
		if (last && cp === last[1] + 1) last[1] = cp;
		else out.push([cp, cp]);
	}
	return out;
}

const DECODER = `
const intervals = (packed) => {
	const numbers = packed ? packed.split(',').map((n) => parseInt(n, 36)) : [];
	const out = [];
	for (let i = 0, at = 0; i < numbers.length; i += 2) out.push([at + numbers[i], (at += numbers[i] + numbers[i + 1])]);
	return out;
};
for (const font of fontData.fonts) {
	if (typeof font.ranges !== 'string') continue;
	font.ranges = intervals(font.ranges);
	const exceptions = {};
	for (const [width, packed] of Object.entries(font.exceptions)) {
		for (const [from, to] of intervals(packed)) for (let cp = from; cp <= to; cp++) exceptions[cp] = Number(width);
	}
	font.exceptions = exceptions;
}
`;

export function packFontTables(source: string): string {
	const from = source.indexOf(START);
	const to = source.indexOf(END);
	if (from < 0 || to < 0) throw new Error('pretext changed shape: update scripts/pack-font-tables.ts');
	const data = JSON.parse(source.slice(from + START.length, to).trim().replace(/;$/, ''));

	let packed = 0;
	for (const font of data.fonts) {
		if (!font.ranges || !font.exceptions) continue;
		const byWidth: Record<string, number[]> = {};
		for (const [cp, width] of Object.entries(font.exceptions)) (byWidth[String(width)] ??= []).push(Number(cp));
		font.exceptions = Object.fromEntries(Object.entries(byWidth).map(([width, cps]) => [width, encode(runs(cps))]));
		font.ranges = encode(font.ranges);
		packed += 1;
	}
	if (!packed) throw new Error('pretext has no ranged font left to pack: remove scripts/pack-font-tables.ts');

	return `${source.slice(0, from)}${START}${JSON.stringify(data)};\n${DECODER}${source.slice(to)}`;
}
