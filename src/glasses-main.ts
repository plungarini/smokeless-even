/**
 * Pure-TypeScript entry point for the glasses/HUD layer.
 *
 * Runs in parallel with `main.tsx` (the React web UI). Both scripts are
 * loaded by `index.html`; they communicate only through the shared
 * `appStore` singleton. Neither imports the other.
 */

import { waitForEvenAppBridge } from '@evenrealities/even_hub_sdk';
import { firstPaintReady, startBootstrap } from './app/bootstrap';
import { appStore } from './app/store';
import { initEventDispatcher } from './glasses/events';
import { initRenderLoop, scheduleRender } from './glasses/render-loop';
import { Router } from './glasses/router';
import { HudSession } from './glasses/session';
import { syncWithStore, TAB_TO_VIEW } from './glasses/store-sync';
import { HistoryView } from './glasses/screens/history';
import { HomeView } from './glasses/screens/home';
import { StatsView } from './glasses/screens/stats';

/** The longest the first page waits for the cached numbers before showing "connecting". */
const CACHE_WAIT_MS = 300;

async function main(): Promise<void> {
	// Fire bootstrap (idempotent; React also calls this).
	void startBootstrap();

	let bridge;
	try {
		bridge = await waitForEvenAppBridge();
	} catch (error) {
		console.error('[GlassesMain] bridge unavailable', error);
		return;
	}

	// One page built with the cached numbers beats a "connecting" page rebuilt a moment later.
	await Promise.race([firstPaintReady(), new Promise((resolve) => setTimeout(resolve, CACHE_WAIT_MS))]);

	const session = new HudSession(bridge);

	const homeView = new HomeView();
	const statsView = new StatsView();
	const historyView = new HistoryView();

	const initialKey = TAB_TO_VIEW[appStore.getState().tab] ?? 'home';
	const router = new Router(
		{
			home: homeView,
			stats: statsView,
			history: historyView,
		},
		initialKey,
	);

	initRenderLoop(session, router);
	initEventDispatcher(bridge, router);

	syncWithStore(router);
	router.subscribe(scheduleRender);
	scheduleRender();
}

void main().catch((error) => {
	console.error('[GlassesMain] fatal', error);
});
