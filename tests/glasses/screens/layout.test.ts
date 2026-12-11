import { describe, expect, it } from 'vitest';
import { STATUS_LAYOUT } from '../../../src/glasses/screens/status';
import { SCREENS } from '../../support/screens';

const layouts = [...new Map(SCREENS.map(([, state]) => [state.layout.key, state.layout])).values()];

describe.each(layouts.map((layout) => [layout.key, layout] as const))('layout %s', (_, layout) => {
	const texts = layout.textDescriptors;
	const images = layout.imageDescriptors ?? [];
	const all = [...texts, ...images];

	it('stays within the container limits', () => {
		expect(texts.length).toBeLessThanOrEqual(8);
		expect(images.length).toBeLessThanOrEqual(4);
		expect(all.length).toBeLessThanOrEqual(12);
	});

	it('has unique ids, names and stacking order', () => {
		for (const key of ['containerID', 'containerName', 'zOrderIndex'] as const) {
			expect(new Set(all.map((box) => box[key])).size).toBe(all.length);
		}
	});

	it('captures events with the shield only', () => {
		expect(texts.filter((box) => box.isEventCapture === 1).map((box) => box.containerName)).toEqual(['shield']);
	});

	it('keeps everything on the canvas and images within their size bounds', () => {
		for (const box of all) {
			expect(box.xPosition + box.width).toBeLessThanOrEqual(576);
			expect(box.yPosition + box.height).toBeLessThanOrEqual(288);
		}
		for (const image of images) {
			expect(image.width).toBeGreaterThanOrEqual(20);
			expect(image.width).toBeLessThanOrEqual(288);
			expect(image.height).toBeGreaterThanOrEqual(20);
			expect(image.height).toBeLessThanOrEqual(144);
		}
	});

	it('does not overlap visible boxes', () => {
		const visible = all.filter((box) => box.containerName !== 'shield');
		for (const [i, a] of visible.entries()) {
			for (const b of visible.slice(i + 1)) {
				// The question and its cover are meant to sit on the home screen.
				if ([a, b].some((box) => box.containerName === 'confirm' || box.containerName === 'backdrop')) continue;
				const apart =
					a.xPosition + a.width <= b.xPosition ||
					b.xPosition + b.width <= a.xPosition ||
					a.yPosition + a.height <= b.yPosition ||
					b.yPosition + b.height <= a.yPosition;
				expect(apart, `${a.containerName} / ${b.containerName}`).toBe(true);
			}
		}
	});
});

describe('grid', () => {
	it.each(layouts.filter((l) => l.imageDescriptors?.length).map((l) => [l.key, l] as const))(
		'%s keeps the pictures well clear of the right-hand text',
		(_, layout) => {
			const column = layout.textDescriptors.filter((b) => b.containerName === 'labels' || b.containerName === 'message');
			for (const box of column) {
				// Only pictures level with the text count: the history timeline runs below it, full width.
				const beside = layout.imageDescriptors!.filter(
					(b) => b.containerName !== 'backdrop' && b.yPosition < box.yPosition + box.height && b.yPosition + b.height > box.yPosition,
				);
				const right = Math.max(...beside.map((b) => b.xPosition + b.width));
				expect(box.xPosition + (box.paddingLength ?? 0) - right).toBeGreaterThanOrEqual(48);
			}
		},
	);
});

describe('shields', () => {
	it('keeps the hardware-verified geometry', () => {
		for (const layout of layouts.filter((l) => l.key !== STATUS_LAYOUT.key)) {
			expect(layout.textDescriptors[0]).toMatchObject({ containerID: 0, xPosition: 0, yPosition: 0, width: 0, height: 288, zOrderIndex: 0 });
		}
		expect(STATUS_LAYOUT.textDescriptors.find((box) => box.containerName === 'shield')).toMatchObject({
			containerID: 2,
			width: 576,
			height: 288,
			zOrderIndex: 1,
		});
	});

	it('has no Close item in any menu', () => {
		for (const layout of layouts) {
			const names = (layout.menu?.menuItems ?? []).map((item) => item.itemName?.toLowerCase());
			expect(names).not.toContain('close');
		}
	});
});
