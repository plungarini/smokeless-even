import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as original from '@evenrealities/pretext';
import { packFontTables } from '../../scripts/pack-font-tables';

const source = readFileSync(new URL('../../node_modules/@evenrealities/pretext/dist/font_measure.js', import.meta.url), 'utf8');

describe('packed pretext tables', () => {
	it('measure every codepoint as the library does', async () => {
		const code = packFontTables(source);
		expect(code.length).toBeLessThan(source.length);
		const packed: typeof original = await import(/* @vite-ignore */ `data:text/javascript,${encodeURIComponent(code)}`);

		const different: number[] = [];
		for (let cp = 0; cp <= 0x1ffff; cp++) {
			if (packed.getAdvW(cp) !== original.getAdvW(cp)) different.push(cp);
		}
		expect(different).toEqual([]);
		const text = 'Log a cigarette? [ No ] Yes AVATAR 12:45 한글 漢字，。';
		expect(packed.getTextWidth(text)).toBe(original.getTextWidth(text));
		expect(packed.pxTruncate(text, 240)).toBe(original.pxTruncate(text, 240));
	});
});
