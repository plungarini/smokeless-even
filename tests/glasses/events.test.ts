import { OsEventTypeList, type EvenAppBridge, type EvenHubEvent } from '@evenrealities/even_hub_sdk';
import { describe, expect, it, vi } from 'vitest';
import { appStore } from '../../src/app/store';
import { initEventDispatcher } from '../../src/glasses/events';
import { MENU_ID } from '../../src/glasses/menus';
import { invalidateImages } from '../../src/glasses/render-loop';
import type { Router } from '../../src/glasses/router';
import { deleteLogEntry, fetchTodayEntries } from '../../src/services/db.service';

vi.mock('../../src/services/db.service', () => ({
	deleteLogEntry: vi.fn(),
	fetchLastLogEntry: vi.fn(async () => null),
	fetchTodayEntries: vi.fn(async () => []),
}));
vi.mock('../../src/glasses/render-loop', () => ({ invalidateImages: vi.fn(), scheduleRender: vi.fn() }));

describe('foreground events', () => {
	it('resends the images on enter only', () => {
		let emit: (event: EvenHubEvent) => void = () => {};
		const bridge = { onEvenHubEvent: (handler: typeof emit) => (emit = handler) } as unknown as EvenAppBridge;
		initEventDispatcher(bridge, { currentKey: 'stats', currentView: {} } as Router);

		emit({ sysEvent: { eventType: OsEventTypeList.FOREGROUND_EXIT_EVENT } } as EvenHubEvent);
		expect(invalidateImages).not.toHaveBeenCalled();
		emit({ sysEvent: { eventType: OsEventTypeList.FOREGROUND_ENTER_EVENT } } as EvenHubEvent);
		expect(invalidateImages).toHaveBeenCalledTimes(1);
	});
});

describe('menu: undo last log', () => {
	it('deletes the newest entry of today even when nothing changed in this session', async () => {
		let emit: (event: EvenHubEvent) => void = () => {};
		const bridge = { onEvenHubEvent: (handler: typeof emit) => (emit = handler) } as unknown as EvenAppBridge;
		initEventDispatcher(bridge, { currentKey: 'home', currentView: {} } as Router);
		// Fresh from boot: today's entries have never been loaded into the store.
		appStore.setCanonicalUid('a');
		appStore.setPhase('ready');
		const entry = (id: string) => ({ id, timestamp: new Date(), intervalSincePrevious: null });
		vi.mocked(fetchTodayEntries).mockResolvedValueOnce([entry('older'), entry('newest')]);

		emit({ menuItemClickEvent: { itemID: MENU_ID.undoLast } } as EvenHubEvent);

		await vi.waitFor(() => expect(deleteLogEntry).toHaveBeenCalledWith('a', 'newest'));
	});
});
