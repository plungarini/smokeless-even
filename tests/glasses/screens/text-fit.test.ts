import { getTextWidth, measureTextWrap } from '@evenrealities/pretext';
import { describe, expect, it } from 'vitest';
import { SCREENS } from '../../support/screens';

describe.each(SCREENS)('text of %s', (_, state) => {
	it('fits its containers without a scrollbar', () => {
		for (const box of state.layout.textDescriptors) {
			if (box.containerName === 'shield') continue;
			const content = state.textContents[box.containerName];
			expect(content, box.containerName).toBeTruthy();
			const padding = box.paddingLength ?? 0;
			const inner = box.width - padding * 2;
			const lines =
				box.containerName === 'message'
					? measureTextWrap(content!, inner).lineCount
					: content!.split('\n').length;
			expect(lines * 27, box.containerName).toBeLessThanOrEqual(box.height - padding * 2);
			if (box.containerName === 'message') continue;
			for (const line of content!.split('\n')) {
				expect(getTextWidth(line), `${box.containerName}: ${line}`).toBeLessThanOrEqual(inner - 4);
			}
		}
	});
});

describe('image contents', () => {
	it.each(SCREENS)('%s draws every image at its container size', (_, state) => {
		for (const box of state.layout.imageDescriptors ?? []) {
			const raster = state.images![box.containerName]!.draw();
			expect([raster.width, raster.height]).toEqual([box.width, box.height]);
			// The cover under the question is black on purpose.
			expect(raster.pixels().some((level) => level > 0)).toBe(box.containerName !== 'backdrop');
		}
	});
});
