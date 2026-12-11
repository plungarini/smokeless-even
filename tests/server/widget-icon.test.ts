import { readFileSync } from 'node:fs';
import UPNG from 'upng-js';
import { describe, expect, it } from 'vitest';
import { svgCells } from '../support/app-icon';

const file = (path: string) => readFileSync(new URL(`../../public/${path}`, import.meta.url));

describe('widget icon', () => {
	it('is the app icon, pixel for pixel, white on transparent', () => {
		const bytes = file('widget/icon.png');
		const image = UPNG.decode(new Uint8Array(bytes).buffer);
		expect([image.width, image.height]).toEqual([24, 24]);
		const rgba = new Uint8Array(UPNG.toRGBA8(image)[0]!);
		const opaque: string[] = [];
		for (let i = 0; i < 24 * 24; i++) {
			const alpha = rgba[i * 4 + 3];
			expect([0, 255]).toContain(alpha);
			if (!alpha) continue;
			expect([...rgba.subarray(i * 4, i * 4 + 3)]).toEqual([255, 255, 255]);
			opaque.push(`${i % 24},${Math.floor(i / 24)}`);
		}
		expect(opaque.sort()).toEqual(svgCells());
	});
});
