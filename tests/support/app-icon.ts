import { readFileSync } from 'node:fs';

/** The cells of public/icon.svg as `x,y`: only integer rectangles, `M x y h w v h h -w Z`. */
export function svgCells(): string[] {
	const svg = readFileSync(new URL('../../public/icon.svg', import.meta.url), 'utf8');
	const path = /<path d="([^"]+)"/.exec(svg)![1]!;
	const rects = [...path.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)h-\3Z/g)];
	if (rects.map((rect) => rect[0]).join('') !== path) throw new Error('icon.svg is no longer only rectangles');
	return rects
		.flatMap(([, x, y, w, h]) =>
			Array.from(
				{ length: Number(w) * Number(h) },
				(_, i) => `${Number(x) + (i % Number(w))},${Number(y) + Math.floor(i / Number(w))}`,
			),
		)
		.sort();
}
