// menus.ts - Native contextual menus (tap, then long press) per glasses screen.
// Order: page-specific actions first, then every screen (selecting the current one is a
// no-op), then Close last (the OS does not add a close row on device).
// A menu only changes on page rebuild, so each screen has its own layout key.

import { MenuContainerProperty, MenuItemProperty } from '@evenrealities/even_hub_sdk';

import type { ViewKey } from './router';

/** Stable, non-zero item IDs shared by every menu. */
export const MENU_ID = {
	home: 1,
	stats: 2,
	history: 3,
	undoLast: 10,
	statsWeek: 20,
	statsMonth: 21,
	statsYear: 22,
	historyToday: 30,
	close: 99,
} as const;

const PAGES: Array<{ view: ViewKey; id: number; label: string }> = [
	{ view: 'home', id: MENU_ID.home, label: 'Home' },
	{ view: 'stats', id: MENU_ID.stats, label: 'Stats' },
	{ view: 'history', id: MENU_ID.history, label: 'History' },
];

/** Menu item ID -> destination screen. */
export const MENU_ID_TO_VIEW: Record<number, ViewKey> = Object.fromEntries(
	PAGES.map((p) => [p.id, p.view]),
) as Record<number, ViewKey>;

const item = (itemName: string, itemID: number) => new MenuItemProperty({ itemName, itemID });

const closeItem = () => item('Close', MENU_ID.close);

function actionsFor(view: ViewKey): MenuItemProperty[] {
	switch (view) {
		case 'home':
			return [item('Undo last log', MENU_ID.undoLast)];
		case 'stats':
			return [item('Week', MENU_ID.statsWeek), item('Month', MENU_ID.statsMonth), item('Year', MENU_ID.statsYear)];
		case 'history':
			return [item('Today', MENU_ID.historyToday)];
	}
}

export function menuFor(view: ViewKey): MenuContainerProperty {
	return new MenuContainerProperty({
		menuItems: [...actionsFor(view), ...PAGES.map((p) => item(p.label, p.id)), closeItem()],
	});
}

/** Boot / onboarding / blocked screens: nothing to navigate, but the user can always leave. */
export function statusMenu(): MenuContainerProperty {
	return new MenuContainerProperty({ menuItems: [closeItem()] });
}
