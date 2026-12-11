import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildStatusRenderState } from '../../src/glasses/screens/status';
import { fakeBridge } from '../support/fake-bridge';
import { history, home } from '../support/screens';

async function newSession() {
	// The session keeps page state at module level, like the one bridge it talks to.
	vi.resetModules();
	const { HudSession } = await import('../../src/glasses/session');
	const fake = fakeBridge();
	return { session: new HudSession(fake.bridge), ...fake };
}

describe('HudSession images', () => {
	beforeEach(() => {
		vi.spyOn(console, 'log').mockImplementation(() => {});
	});

	it('sends images only after the page exists, then not again on the tick', async () => {
		const { session, state } = await newSession();
		await session.render(home());
		expect(state.calls).toEqual(['create', 'image:count', 'image:pips', 'image:icon']);
		state.calls.length = 0;
		await session.render(home({ now: new Date(2026, 11, 10, 14, 32, 6) }));
		expect(state.calls).toEqual(['text:values']);
	});

	it('does not send the texts again after a rebuild', async () => {
		const { session, state } = await newSession();
		await session.render(home());
		state.calls.length = 0;
		await session.render(history());
		expect(state.calls.filter((call) => call.startsWith('text:'))).toEqual([]);
	});

	it('gives up on this page\'s pictures when another page is waiting', async () => {
		const { session, state } = await newSession();
		const first = session.render(buildStatusRenderState('booting', null));
		// Wait for the page to exist: the picture is now waiting out the settle time.
		await vi.waitFor(() => expect(state.calls).toEqual(['create']));
		session.interrupt();
		await first;
		await session.render(home());
		expect(state.calls).toEqual(['create', 'rebuild', 'image:count', 'image:pips', 'image:icon']);
	});

	it('resends all images after a rebuild', async () => {
		const { session, state } = await newSession();
		await session.render(home());
		await session.render(history());
		state.calls.length = 0;
		await session.render(home());
		expect(state.calls[0]).toBe('rebuild');
		expect(state.calls.filter((call) => call.startsWith('image:'))).toEqual(['image:count', 'image:pips', 'image:icon']);
	});

	it('resends the images once after the app returns to the foreground', async () => {
		const { session, state } = await newSession();
		await session.render(home());
		session.invalidateImages();
		state.calls.length = 0;
		await session.render(home());
		await session.render(home());
		expect(state.calls).toEqual(['image:count', 'image:pips', 'image:icon']);
	});

	it('upgrades a line whose brightness alone changed', async () => {
		const { session, state } = await newSession();
		await session.render(home());
		state.calls.length = 0;
		await session.render({ ...home(), textColors: { state: 4 } });
		expect(state.calls).toContain('text:state');
	});
});
