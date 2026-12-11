import { OsEventTypeList, type EvenAppBridge, type EvenHubEvent } from '@evenrealities/even_hub_sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appStore } from '../../src/app/store';
import { initEventDispatcher } from '../../src/glasses/events';
import { MENU_ID } from '../../src/glasses/menus';
import { Router, type View } from '../../src/glasses/router';
import { HomeView } from '../../src/glasses/screens/home';
import { syncWithStore } from '../../src/glasses/store-sync';
import { fakeBridge } from '../support/fake-bridge';

vi.mock('../../src/glasses/render-loop', () => ({ invalidateImages: vi.fn(), scheduleRender: vi.fn() }));

const { CLICK_EVENT, DOUBLE_CLICK_EVENT, SCROLL_TOP_EVENT, SCROLL_BOTTOM_EVENT, FOREGROUND_EXIT_EVENT } =
	OsEventTypeList;

let cleanup: Array<() => void> = [];
let clock = Date.now();

function setup() {
	const exit = vi.fn(async () => true);
	let emit: (event: EvenHubEvent) => void = () => {};
	const bridge = {
		onEvenHubEvent: (handler: typeof emit) => (emit = handler),
		shutDownPageContainer: exit,
	} as unknown as EvenAppBridge;
	const home = new HomeView();
	const other = (key: 'stats' | 'history'): View => ({ key, layout: home.layout, contents: home.contents, handleEvent() {} });
	const router = new Router({ home, stats: other('stats'), history: other('history') });
	initEventDispatcher(bridge, router);
	cleanup.push(syncWithStore(router), () => home.exit());
	const gesture = (eventType: OsEventTypeList | undefined) => emit({ textEvent: { eventType } } as EvenHubEvent);
	const open = () => home.layout().key === 'root-home-confirm';
	const choice = () => (home.contents().textContents.confirm?.includes('[ Yes ]') ? 'yes' : 'no');
	return { gesture, emit: (event: object) => emit(event as EvenHubEvent), home, router, exit, open, choice };
}

describe('log confirmation', () => {
	let log: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		vi.useFakeTimers();
		// The double-tap cooldown is module state: start every test well past the last one.
		vi.setSystemTime((clock += 3_600_000));
		appStore.setPhase('ready');
		appStore.setTab('home');
		log = vi.spyOn(appStore, 'logSmoke').mockResolvedValue({ ok: true });
	});
	afterEach(() => {
		cleanup.forEach((stop) => stop());
		cleanup = [];
		vi.restoreAllMocks();
		vi.useRealTimers();
	});

	it.each([CLICK_EVENT, undefined])('asks before logging, starting on no (event %s)', (event) => {
		const t = setup();
		t.gesture(event);
		expect(t.open()).toBe(true);
		expect(t.choice()).toBe('no');
		expect(log).not.toHaveBeenCalled();
	});

	it('answers no with a second tap, so two quick taps log nothing', () => {
		const t = setup();
		t.gesture(CLICK_EVENT);
		t.gesture(CLICK_EVENT);
		expect(t.open()).toBe(false);
		expect(log).not.toHaveBeenCalled();
	});

	it.each([SCROLL_TOP_EVENT, SCROLL_BOTTOM_EVENT])('logs after a swipe to yes and a tap (swipe %s)', async (swipe) => {
		const t = setup();
		t.gesture(CLICK_EVENT);
		t.gesture(swipe);
		expect(t.choice()).toBe('yes');
		t.gesture(CLICK_EVENT);
		expect(t.open()).toBe(false);
		expect(log).toHaveBeenCalledTimes(1);
		expect(t.home.contents().textContents.state).toBe('Logging...');
		await vi.advanceTimersByTimeAsync(0);
		expect(t.home.contents().textContents.state).toBe('Smoke logged');
		await vi.advanceTimersByTimeAsync(1500);
		expect(t.home.contents().textContents.state).toBe(' ');
	});

	it('says when logging failed', async () => {
		log.mockResolvedValue({ ok: false, errorMessage: 'Could not log smoke.' });
		const t = setup();
		t.gesture(CLICK_EVENT);
		t.gesture(SCROLL_TOP_EVENT);
		t.gesture(CLICK_EVENT);
		await vi.advanceTimersByTimeAsync(0);
		expect(t.home.contents().textContents.state).toBe('Could not log smoke.');
	});

	it('toggles once per swipe, and back with the next one', () => {
		const t = setup();
		t.gesture(CLICK_EVENT);
		t.gesture(SCROLL_BOTTOM_EVENT);
		t.gesture(SCROLL_BOTTOM_EVENT);
		expect(t.choice()).toBe('yes');
		vi.advanceTimersByTime(400);
		t.gesture(SCROLL_TOP_EVENT);
		expect(t.choice()).toBe('no');
	});

	it('is cancelled by a double tap, which exits only when nothing is open', () => {
		const t = setup();
		t.gesture(CLICK_EVENT);
		t.gesture(DOUBLE_CLICK_EVENT);
		expect(t.open()).toBe(false);
		expect(t.exit).not.toHaveBeenCalled();
		vi.advanceTimersByTime(400);
		t.gesture(DOUBLE_CLICK_EVENT);
		expect(t.exit).toHaveBeenCalledWith(1);
		expect(log).not.toHaveBeenCalled();
	});

	it('logs nothing on a fast double tap on home, whether or not a tap precedes it', () => {
		const t = setup();
		t.gesture(DOUBLE_CLICK_EVENT);
		expect(t.exit).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(400);
		t.gesture(CLICK_EVENT);
		t.gesture(DOUBLE_CLICK_EVENT);
		expect(t.open()).toBe(false);
		expect(log).not.toHaveBeenCalled();
	});

	it('lapses after 10 s without a gesture', () => {
		const t = setup();
		t.gesture(CLICK_EVENT);
		vi.advanceTimersByTime(8000);
		t.gesture(SCROLL_TOP_EVENT);
		vi.advanceTimersByTime(9999);
		expect(t.open()).toBe(true);
		vi.advanceTimersByTime(1);
		expect(t.open()).toBe(false);
		expect(log).not.toHaveBeenCalled();
	});

	it.each([
		['a menu selection', (t: ReturnType<typeof setup>) => t.emit({ menuItemClickEvent: { itemID: MENU_ID.stats } })],
		['a tab change on the phone', () => appStore.setTab('settings')],
		['leaving the ready phase', () => appStore.setPhase('booting')],
		['the app leaving the foreground', (t: ReturnType<typeof setup>) => t.emit({ sysEvent: { eventType: FOREGROUND_EXIT_EVENT } })],
	])('closes without logging on %s', (_name, act) => {
		const t = setup();
		t.gesture(CLICK_EVENT);
		act(t);
		expect(t.home.layout().key).toBe('root-home');
		expect(log).not.toHaveBeenCalled();
	});

	it('ignores events that are not gestures, and taps while not ready', () => {
		const t = setup();
		t.emit({ audioEvent: {} });
		expect(t.open()).toBe(false);
		appStore.setPhase('blocked');
		t.gesture(CLICK_EVENT);
		expect(t.open()).toBe(false);
	});

	it('rebuilds home afterwards with its pictures sent exactly once', async () => {
		vi.useRealTimers();
		const { HudSession } = await import('../../src/glasses/session');
		const fake = fakeBridge();
		const session = new HudSession(fake.bridge);
		const t = setup();
		const render = () => session.render({ layout: t.home.layout(), ...t.home.contents() });
		await render();
		t.gesture(CLICK_EVENT);
		fake.state.calls.length = 0;
		await render();
		// One rebuild with every text, then the home pictures again and the cover under the question.
		const pictures = ['image:count', 'image:pips', 'image:icon'];
		expect(fake.state.calls).toEqual(['rebuild', ...pictures, 'image:backdrop']);
		fake.state.calls.length = 0;
		t.gesture(CLICK_EVENT);
		await render();
		await render();
		expect(fake.state.calls[0]).toBe('rebuild');
		expect(fake.state.calls.filter((call) => call.startsWith('image:'))).toEqual(pictures);
	});
});
