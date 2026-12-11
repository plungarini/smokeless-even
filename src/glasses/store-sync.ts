import { appStore, type AppState } from '../app/store';
import type { AppTab } from '../features/smokeless/ui/types';
import { scheduleRender } from './render-loop';
import type { Router, ViewKey } from './router';

export const TAB_TO_VIEW: Partial<Record<AppTab, ViewKey>> = {
	home: 'home',
	stats: 'stats',
	history: 'history',
};

/**
 * Keeps the glasses in step with the store: a tab change on the phone moves the router (the glasses
 * menu does that itself), and a popup closes when the page changes or the app stops being ready.
 */
export function syncWithStore(router: Router): () => void {
	let lastTab: AppState['tab'] = appStore.getState().tab;
	return appStore.subscribe(() => {
		const state = appStore.getState();
		if (state.phase !== 'ready') router.currentView.dismiss?.();
		if (state.tab !== lastTab) {
			lastTab = state.tab;
			router.currentView.dismiss?.();
			const target = TAB_TO_VIEW[state.tab];
			if (target && router.currentKey !== target) router.reset(target);
		}
		scheduleRender();
	});
}
