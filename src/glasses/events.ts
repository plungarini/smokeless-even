import { OsEventTypeList, type EvenAppBridge, type EvenHubEvent } from '@evenrealities/even_hub_sdk';
import { appStore } from '../app/store';
import { stopHomeTimer, startHomeTimer } from './home-timer';
import { MENU_ID, MENU_ID_TO_VIEW } from './menus';
import { invalidateImages, scheduleRender } from './render-loop';
import type { Router } from './router';

const DOUBLE_CLICK_COOLDOWN_MS = 300;
let lastDoubleClickTime = 0;

function resolveEventType(event: EvenHubEvent): number | undefined {
	return event.textEvent?.eventType ?? event.sysEvent?.eventType ?? event.listEvent?.eventType;
}

function closeApp(bridge: EvenAppBridge): void {
	// System exit confirmation (required on the root page).
	void bridge.shutDownPageContainer(1).catch((error) => {
		console.error('[GlassesEvents] shutDownPageContainer failed', error);
	});
}

function handleMenuSelection(itemID: number, router: Router): void {
	// Menu actions need a loaded account (status screens have no menu).
	if (appStore.getState().phase !== 'ready') return;
	router.currentView.dismiss?.();

	const view = MENU_ID_TO_VIEW[itemID];
	if (view) {
		appStore.setTab(view);
		router.reset(view);
		return;
	}

	switch (itemID) {
		case MENU_ID.undoLast:
			void appStore.undoLastLog();
			break;
		case MENU_ID.statsWeek:
			appStore.setStatsPeriod('week');
			break;
		case MENU_ID.statsMonth:
			appStore.setStatsPeriod('month');
			break;
		case MENU_ID.statsYear:
			appStore.setStatsPeriod('year');
			break;
		case MENU_ID.historyToday:
			appStore.resetHistoryDayToToday();
			break;
	}
}

/**
 * Route bridge events: menu selections and the root double-tap exit are handled here;
 * everything else goes to the active view (single dispatch, top of the router stack).
 */
export function initEventDispatcher(bridge: EvenAppBridge, router: Router): void {
	bridge.onEvenHubEvent((event) => {
		try {
			// Menu selections carry no textEvent/sysEvent type: handle them first so the
			// views never mistake them for a tap.
			const menuItemID = event.menuItemClickEvent?.itemID;
			if (menuItemID !== undefined) {
				handleMenuSelection(menuItemID, router);
				return;
			}

			const type = resolveEventType(event);

			if (type === OsEventTypeList.DOUBLE_CLICK_EVENT) {
				const now = Date.now();
				if (now - lastDoubleClickTime < DOUBLE_CLICK_COOLDOWN_MS) return;
				lastDoubleClickTime = now;
				// With a popup open, a double tap cancels it instead of asking to exit.
				if (router.currentView.dismiss?.()) return;
				closeApp(bridge);
				return;
			}

			if (type === OsEventTypeList.FOREGROUND_ENTER_EVENT || type === OsEventTypeList.FOREGROUND_EXIT_EVENT) {
				// Idempotent: the menu overlay raises these on every open/close, and an Android
				// suspend can silently kill the home interval, so re-arm it and repaint.
				if (router.currentKey === 'home') {
					stopHomeTimer();
					startHomeTimer();
				}
				if (type === OsEventTypeList.FOREGROUND_ENTER_EVENT) invalidateImages();
				else router.currentView.dismiss?.();
				scheduleRender();
				return;
			}

			router.currentView.handleEvent(event);
		} catch (error) {
			console.error('[GlassesEvents] handler threw', error);
		}
	});
}
