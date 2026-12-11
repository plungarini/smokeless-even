import { describe, expect, it } from 'vitest';
import { seriesWindow } from '../../../src/glasses/screens/stats/stats-hud';
import { buildStatusRenderState } from '../../../src/glasses/screens/status';
import type { Raster } from '../../../server/shared/art';
import { confirm, history, home, stats } from '../../support/screens';

/** Left and right edges of the lit pixels of a picture. */
const edges = (raster: Raster) => {
	const xs = [...raster.pixels().entries()].filter(([, level]) => level > 0).map(([i]) => i % raster.width);
	return [Math.min(...xs), Math.max(...xs) + 1] as const;
};

describe('left zone', () => {
	it.each([9, 12, 128, 999])('centres the number (%i) over a bar as wide as the zone', (todayCount) => {
		const { images } = home({ todayCount });
		const [left, right] = edges(images!.count!.draw());
		expect(Math.abs(left - (256 - right))).toBeLessThanOrEqual(1);
		expect(edges(images!.pips!.draw())).toEqual([0, 256]);
	});

	it('runs the week chart to the same edges as the bar', () => {
		expect(edges(stats().images!.chart!.draw())).toEqual([0, 256]);
	});

	it('centres the day count in History too', () => {
		const [left, right] = edges(history().images!.count!.draw());
		expect(Math.abs(left - (256 - right))).toBeLessThanOrEqual(1);
	});
});

describe('header', () => {
	it('carries the app icon, and only there', () => {
		for (const state of [home(), stats(), history(), confirm(), buildStatusRenderState('booting', null)]) {
			const icons = state.layout.imageDescriptors!.filter((box) => box.containerName === 'icon');
			expect(icons).toHaveLength(1);
			expect(icons[0]).toMatchObject({ yPosition: 23, width: 24, height: 20 });
		}
	});
});

describe('question', () => {
	it('is stacked on the home screen, which stays as it was', () => {
		const behind = home();
		const asked = confirm();
		expect(asked.textContents).toMatchObject(behind.textContents);
		for (const name of ['count', 'pips', 'icon']) expect(asked.images![name]!.key).toBe(behind.images![name]!.key);
		const box = asked.layout.textDescriptors.find((text) => text.containerName === 'confirm')!;
		const cover = asked.layout.imageDescriptors!.find((image) => image.containerName === 'backdrop')!;
		const all = [...asked.layout.textDescriptors, ...asked.layout.imageDescriptors!];
		expect(box.zOrderIndex).toBe(Math.max(...all.map((each) => each.zOrderIndex)));
		expect(cover.zOrderIndex).toBe(box.zOrderIndex - 1);
		expect([cover.xPosition, cover.yPosition, cover.width, cover.height]).toEqual([box.xPosition, box.yPosition, box.width, box.height]);
		expect(asked.images!.backdrop!.draw().pixels().every((level) => level === 0)).toBe(true);
	});
});

describe('status', () => {
	it('centres the message and leaves no word alone', () => {
		const { textContents } = buildStatusRenderState('onboarding', null);
		expect(textContents.top).toBe('Smokeless · Setup');
		const lines = textContents.message!.split('\n').filter((line) => line.trim());
		expect(lines).toHaveLength(2);
		for (const line of lines) expect(line.trim().split(' ').length).toBeGreaterThan(2);
		expect(lines.every((line) => line.startsWith(' '))).toBe(true);
	});
});

describe('stats', () => {
	it('keeps a plain top line and compares nothing', () => {
		expect(stats().textContents.top).toBe('Stats · Week');
		expect(stats().textContents.labels).toBe('Total\n \nPer day\n \nAvg gap');
		expect(stats({ period: 'year' }).textContents.top).toBe('Stats · Year');
	});

	it('keeps a six month window for the year', () => {
		const months = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
		expect(seriesWindow(months, 'year', 2)).toEqual([0, 1, 2, 3, 4, 5]);
		expect(seriesWindow(months, 'year', 11)).toEqual([6, 7, 8, 9, 10, 11]);
		expect(seriesWindow(months, 'week', 11)).toBe(months);
	});
});

describe('history', () => {
	it('marks past days and lists the day', () => {
		expect(history().textContents.top).toBe('History · Thu 10 Dec · Today');
		expect(history('2026-12-09', []).textContents.top).toBe('History · Wed 9 Dec · Yesterday');
		expect(history('2026-12-09', []).textContents.values).toBe('--\n--\n \n--\n--');
		expect(history().textContents.values?.split('\n').slice(0, 2)).toEqual(['08:15', '21:54']);
	});
});
