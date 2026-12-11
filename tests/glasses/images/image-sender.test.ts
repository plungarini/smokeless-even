import { describe, expect, it } from 'vitest';
import { ImageSender } from '../../../src/glasses/images';
import { fakeBridge } from '../../support/fake-bridge';
import { home } from '../../support/screens';

describe('ImageSender', () => {
	it('sends each image once while nothing changes', async () => {
		const { bridge, state } = fakeBridge();
		const sender = new ImageSender(0);
		await sender.send(bridge, home());
		await sender.send(bridge, home({ now: new Date(2026, 11, 10, 14, 32, 6) }));
		expect(state.calls).toEqual(['image:count', 'image:pips', 'image:icon']);
	});

	it('sends only what changed', async () => {
		const { bridge, state } = fakeBridge();
		const sender = new ImageSender(0);
		await sender.send(bridge, home({ todayCount: 9, average: 0 }));
		state.calls.length = 0;
		await sender.send(bridge, home({ todayCount: 9, average: 20 }));
		expect(state.calls).toEqual(['image:pips']);
	});

	it('resends everything after a reset', async () => {
		const { bridge, state } = fakeBridge();
		const sender = new ImageSender(0);
		await sender.send(bridge, home());
		sender.reset();
		await sender.send(bridge, home());
		expect(state.calls).toHaveLength(6);
	});

	it('retries a failed send on the next render', async () => {
		const { bridge, state } = fakeBridge();
		const sender = new ImageSender(0);
		state.failImages = 1;
		await sender.send(bridge, home());
		await sender.send(bridge, home());
		expect(state.calls).toEqual(['fail:count', 'image:pips', 'image:icon', 'image:count']);
	});
});
