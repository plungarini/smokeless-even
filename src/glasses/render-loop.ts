import { appStore } from '../app/store';
import type { Router } from './router';
import { HudSession } from './session';
import type { HudRenderState } from './types';
import { STATUS_LAYOUT, buildStatusRenderState } from './screens/status';

let session: HudSession | null = null;
let router: Router | null = null;
let isRendering = false;
let renderQueued = false;
let renderingLayout: string | null = null;

/**
 * Wire the render loop to a concrete session + router. Call once from
 * `glasses-main.ts` after the bridge is obtained.
 */
export function initRenderLoop(glassesSession: HudSession, glassesRouter: Router): void {
	session = glassesSession;
	router = glassesRouter;
}

/** Forget which pictures were sent, so the next render sends them again. */
export function invalidateImages(): void {
	session?.invalidateImages();
}

/**
 * Schedule a render of the current view. Debounced via the `isRendering` /
 * `renderQueued` pair — at most one render is in-flight plus one queued.
 */
export function scheduleRender(): void {
	if (!session || !router) return;
	if (isRendering) {
		renderQueued = true;
		if (renderingLayout !== null && nextLayoutKey() !== renderingLayout) session.interrupt();
		return;
	}
	isRendering = true;
	void doRender()
		.catch((error) => {
			console.error('[GlassesRender] render failed', error);
		})
		.finally(() => {
			isRendering = false;
			if (renderQueued) {
				renderQueued = false;
				scheduleRender();
			}
		});
}

/** The router's view is on screen when the data is real, or when home can be painted from the cache. */
function showsView(): boolean {
	const { phase } = appStore.getState();
	return phase === 'ready' || (phase === 'cached' && router?.currentKey === 'home');
}

function nextLayoutKey(): string {
	return showsView() ? router!.currentView.layout().key : STATUS_LAYOUT.key;
}

async function doRender(): Promise<void> {
	if (!session || !router) return;
	const state = appStore.getState();

	const next: HudRenderState = showsView()
		? { layout: router.currentView.layout(), ...router.currentView.contents() }
		: buildStatusRenderState(state.phase, state.statusMessage);

	renderingLayout = next.layout.key;
	await session.render(next);
}
