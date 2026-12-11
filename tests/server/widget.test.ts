import { getTextWidth, measureTextWrap } from '@evenrealities/pretext';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppState } from '../../src/app/store';
import { CHART_SIZE, usualBar } from '../../server/lib/widget';
import { createWidgetMirror } from '../../src/app/widget-mirror';
import { bound, layout, manifest, read, request, type Box, type Response } from '../support/widget';

const NOW = Date.parse('2026-12-11T14:32:00Z');
const stored = (over: Record<string, string> = {}) => ({
	'smk.tz': '60',
	'smk.day': '2026-12-11',
	'smk.count': '9',
	'smk.last': String(NOW - 134 * 60_000),
	'smk.avg': '12.2',
	'smk.todayMax': '11520',
	'smk.ever': '187200',
	'smk.week': '10,13,0,9,14,11,9',
	...over,
});

const bmp = (base64: string) => {
	const bytes = Buffer.from(base64, 'base64');
	expect(bytes.subarray(0, 2).toString()).toBe('BM');
	return { width: bytes.readInt32LE(18), height: bytes.readInt32LE(22), bytes };
};

/** The box around the lit pixels in rows `from` to `to` of an 8 bit widget BMP, or null when all black. */
function lit(base64: string) {
	const { width, height, bytes } = bmp(base64);
	const start = bytes.readUInt32LE(10);
	const stride = Math.ceil(width / 4) * 4;
	const xs: number[] = [];
	const ys: number[] = [];
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			if (!bytes[start + (height - 1 - y) * stride + x]) continue;
			xs.push(x);
			ys.push(y);
		}
	}
	if (!xs.length) return null;
	return { left: Math.min(...xs), right: Math.max(...xs) + 1, top: Math.min(...ys), bottom: Math.max(...ys) + 1 };
}

/** Every container of both views gets content that fits it. */
function render(response: Response) {
	for (const view of ['card', 'expanded']) {
		for (const box of layout[view].textObject as Box[]) {
			const text = bound(response, box.containerName);
			expect(text, `${view}/${box.containerName}`).toBeTruthy();
			expect(Buffer.byteLength(text)).toBeLessThanOrEqual(512);
			const height = text.split('\n').reduce((sum, line) => sum + measureTextWrap(line, box.width).height, 0);
			expect(height, `${view}/${box.containerName}: "${text}" ${getTextWidth(text)}px`).toBeLessThanOrEqual(box.height);
		}
		for (const box of layout[view].imageObject as Box[]) {
			const size = bmp(bound(response, box.containerName));
			expect([size.width, size.height], `${view}/${box.containerName}`).toEqual([box.width, box.height]);
		}
	}
	expect(Buffer.byteLength(JSON.stringify(response))).toBeLessThan(256 * 1024);
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
});
afterEach(() => {
	vi.useRealTimers();
});

describe('widget, as the Even Realities App uses it', () => {
	it('maps the stored values into content that fits both views', async () => {
		const response = await request(stored());
		expect(response).toMatchObject({
			top: 'Today · Fri 11 · 66 in 7 days',
			values: '2h 14m\n13:18\n \n3h 12m\n2d 4h\n \n12/day',
			best: 'Today 3h 12m\nEver 2d 4h',
		});
		render(response);
	});

	it('reads exactly the keys the app mirrors', async () => {
		const written: Record<string, string> = {};
		const mirror = createWidgetMirror(
			async (key, value) => void (written[key] = value),
			() => 0,
		);
		mirror({
			phase: 'ready',
			canonicalUid: 'a',
			today: '2026-12-11',
			todayCount: 3,
			todayCountLoaded: true,
			recentCountsLoaded: true,
			todayEntries: [],
			lastSmokeAt: new Date(NOW - 60_000),
			dailyStats: {},
			userDocument: null,
		} as unknown as AppState);
		const manifestKeys = Object.values(manifest.config as Record<string, { source: { localStorage: string } }>).map(
			(entry) => entry.source.localStorage,
		);
		expect(Object.keys(written).sort()).toEqual(manifestKeys.sort());
		expect((await request(written)).top).toContain('3 in 7 days');
	});

	it('fits the longest values', async () => {
		vi.setSystemTime(Date.parse('2026-09-30T23:59:00Z'));
		const response = await request(
			stored({
				'smk.day': '2026-09-30',
				'smk.count': '99999',
				'smk.avg': '99999',
				'smk.last': String(Date.parse('2025-09-30T23:59:00Z')),
				'smk.todayMax': '999999999',
				'smk.ever': '999999999',
				'smk.week': Array(7).fill('99999').join(','),
			}),
		);
		render(response);
		render(await request(stored({ 'smk.day': '2026-09-30', 'smk.count': '9999', 'smk.avg': '1' })));
		// The widest durations per digit count, e.g. 999d 23h, then years of it.
		for (const days of [99, 999, 8888]) {
			const long = await request(stored({ 'smk.day': '2026-09-30', 'smk.ever': String(days * 86_400 + 23 * 3600) }));
			render(long);
			expect(long.best!.split('\n')[1]).toBe(days < 100 ? 'Ever 99d 23h' : `Ever ${days}d`);
		}
	});

	it.each([
		['nothing stored', {}],
		['emptied keys', Object.fromEntries(Object.keys(stored()).map((key) => [key, '']))],
		['garbage', Object.fromEntries(Object.keys(stored()).map((key) => [key, 'nope']))],
		['an impossible day', stored({ 'smk.day': '2026-02-31' })],
		['a negative count', stored({ 'smk.count': '-3' })],
	])('asks to open the app with %s', async (_name, storage) => {
		const response = await request(storage as Record<string, string>);
		expect(response.top).toBe('Open Smokeless');
		render(response);
		expect(response).toMatchObject({ since: '--', best: 'Today --\nEver --', usual: 'Usual --', days: ' ' });
		expect(response.values).toBe('--\n--\n \n--\n--\n \n--');
		expect(response.bar).toBe('□□□□□□□□□');
		// Two dashes in the middle of the number's picture, and the empty days along the chart's foot.
		expect(lit(response.number!)!.top).toBeGreaterThan(20);
		for (const name of ['weekA', 'weekB']) expect(lit(response[name]!)!.top, name).toBe(99);
	});

	it('draws the app icon in its own picture and nowhere else', async () => {
		const response = await request(stored());
		expect(lit(response.icon!)).toEqual({ left: 0, right: 24, top: 2, bottom: 17 });
	});

	it.each(['1', '9', '15', '128', '999'])('centres the number in its picture (%s)', async (count) => {
		const box = lit((await request(stored({ 'smk.count': count }))).number!)!;
		expect(box.bottom).toBe(61);
		if (count !== '1') expect(Math.abs(box.left - (100 - box.right))).toBeLessThanOrEqual(1);
	});

	it('runs the seven days across two pictures, up to their full height', async () => {
		const response = await request(stored({ 'smk.week': '9,9,9,9,9,9,9' }));
		for (const name of ['weekA', 'weekB']) expect(lit(response[name]!), name).toMatchObject({ top: 0, bottom: 100 });
		expect(lit(response.weekA!)!.right).toBe(90);
		expect(lit(response.weekB!)!.left).toBeLessThan(10);
	});

	it('puts every weekday initial under its bar', async () => {
		const { days } = await request(stored());
		expect(days!.replace(/ /g, '')).toBe('SSMTWTF');
		let seen = 0;
		[...days!].forEach((letter, i) => {
			if (letter === ' ') return;
			const centre = getTextWidth(days!.slice(0, i)) + getTextWidth(letter) / 2;
			expect(Math.abs(centre - (10.5 + seen * 26.5)), `${seen} ${letter}`).toBeLessThanOrEqual(4);
			seen++;
		});
	});

	it.each([
		[0, 12, '□□□□□□□□□'],
		[1, 12, '■□□□□□□□□'],
		[9, 12, '■■■■■■■□□'],
		[11, 12, '■■■■■■■■□'],
		[12, 12, '■■■■■■■■■'],
		[15, 12, '■■■■■■■▦▦'],
		[128, 12, '■▦▦▦▦▦▦▦▦'],
		[3, null, '■■■□□□□□□'],
	] as const)('draws %i against a usual of %s as text as wide as the chart', (count, usual, bar) => {
		expect(usualBar(count, usual)).toBe(bar);
		expect(getTextWidth(bar)).toBe(CHART_SIZE.width);
	});

	it('keeps the card to smoke-free, the bests together and the usual', async () => {
		const response = await request(stored());
		const names = (layout.card.textObject as Box[]).map((box) => box.containerName);
		expect(names).toEqual(['top', 'sinceLabel', 'since', 'bestLabel', 'best', 'usual', 'bar', 'days']);
		expect(response).toMatchObject({ bestLabel: 'Best', best: 'Today 3h 12m\nEver 2d 4h', usual: 'Usual 12/day' });
		expect(response.values!.split('\n')[1]).toBe('13:18');
	});

	it('survives junk in the optional values', async () => {
		const response = await request(
			stored({ 'smk.tz': '9999', 'smk.last': 'none', 'smk.avg': 'x', 'smk.todayMax': '-1', 'smk.ever': '', 'smk.week': 'a,b' }),
		);
		expect(response).toMatchObject({ values: '--\nNone yet\n \n--\n--\n \n--', top: 'Today · Fri 11 · 9 in 7 days' });
		render(response);
	});

	it('starts a new day at zero and shifts the week', async () => {
		vi.setSystemTime(NOW + 24 * 3_600_000);
		const response = await request(stored());
		expect(response.top).toBe('Today · Sat 12 · 56 in 7 days');
		expect(response.values).toBe('1d 2h\nFri 13:18\n \n1d 2h\n2d 4h\n \n12/day');
		render(response);
		vi.setSystemTime(NOW + 30 * 24 * 3_600_000);
		expect((await request(stored())).top).toContain('0 in 7 days');
	});

	it('takes the day from the stored offset', async () => {
		vi.setSystemTime(Date.parse('2026-12-11T23:30:00Z'));
		expect((await request(stored({ 'smk.tz': '60' }))).top).toContain('Sat 12');
		expect((await request(stored({ 'smk.tz': '0' }))).top).toContain('Fri 11');
	});

	it('has default data within the 32 byte initial budget', () => {
		render(manifest.defaultData.response);
		render(read('fixture.json').response);
		for (const box of layout.card.textObject as Box[]) {
			expect(Buffer.byteLength(bound(manifest.defaultData.response, box.containerName)), box.containerName).toBeLessThanOrEqual(32);
		}
	});

	it('keeps the pictures the same in both views, and everything apart and within the limits', () => {
		const images = (view: string) => layout[view].imageObject as Box[];
		const names = (view: string) => images(view).map((b) => `${b.containerID}:${b.containerName}`);
		expect(names('expanded')).toEqual(names('card'));
		for (const view of ['card', 'expanded']) {
			// The chart spans two containers with no seam between them.
			const [a, b] = images(view).slice(2) as [Box, Box];
			expect([b.xPosition, b.yPosition]).toEqual([a.xPosition + a.width, a.yPosition]);
			const { textObject, imageObject, containerTotalNum } = layout[view];
			const boxes = [...textObject, ...imageObject] as Box[];
			for (const [i, one] of boxes.entries()) {
				for (const other of boxes.slice(i + 1)) {
					const apart =
						one.xPosition + one.width <= other.xPosition ||
						other.xPosition + other.width <= one.xPosition ||
						one.yPosition + one.height <= other.yPosition ||
						other.yPosition + other.height <= one.yPosition;
					expect(apart, `${view}: ${one.containerName} / ${other.containerName}`).toBe(true);
				}
			}
			expect(textObject.length).toBeLessThanOrEqual(8);
			expect(imageObject.length).toBeLessThanOrEqual(4);
			expect(containerTotalNum).toBe(boxes.length);
			for (const box of boxes) {
				expect(box.xPosition + box.width, `${view}/${box.containerName}`).toBeLessThanOrEqual(view === 'card' ? 352 : 576);
				expect(box.yPosition + box.height, `${view}/${box.containerName}`).toBeLessThanOrEqual(288);
			}
			for (const box of imageObject as Box[]) {
				expect(Math.max(box.width, box.height)).toBeLessThanOrEqual(100);
				expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(20);
			}
		}
	});
});
