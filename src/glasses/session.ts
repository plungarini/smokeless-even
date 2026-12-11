import {
	CreateStartUpPageContainer,
	RebuildPageContainer,
	StartUpPageCreateResult,
	TextContainerUpgrade,
	type EvenAppBridge,
} from '@evenrealities/even_hub_sdk';
import { ImageSender } from './images';
import { instantiateLayout } from './instantiate-layout';
import type { HudRenderState, HudTextDescriptor } from './types';

// ── Module-level session state ─────────────────────────────────────
// These survive component remounts, React StrictMode double-init, and
// multiple `new HudSession()` calls. The Even bridge only accepts ONE
// `createStartUpPageContainer` per app lifetime — tracking this at module
// scope ensures we never issue a second one. Full reload via the
// `evenHudFullReload` Vite plugin is the only thing that resets these (and
// in that case the bridge is fresh too).

let pageCreated = false;
let activeLayoutKey: string | null = null;
let lastContents: Record<string, string> = {};
let lastColors: Record<string, number | undefined> = {};
const images = new ImageSender();

const colorFor = (state: HudRenderState, d: HudTextDescriptor) => state.textColors?.[d.containerName] ?? d.textColor;

/** Records what a successful create or rebuild just put on the glasses. */
function remember(state: HudRenderState): void {
	activeLayoutKey = state.layout.key;
	lastContents = { ...state.textContents };
	lastColors = Object.fromEntries(state.layout.textDescriptors.map((d) => [d.containerName, colorFor(state, d)]));
	images.reset();
}

function layoutDiagnostic(state: HudRenderState, extra?: Record<string, unknown>) {
	return JSON.stringify({
		...extra,
		key: state.layout.key,
		containerTotalNum: state.layout.textDescriptors.length,
		containers: state.layout.textDescriptors.map((d) => ({
			id: d.containerID,
			name: d.containerName,
			contentLen: (state.textContents[d.containerName] ?? '').length,
			content: state.textContents[d.containerName] ?? '(missing)',
		})),
	});
}

export class HudSession {
	private readonly bridge: EvenAppBridge;

	constructor(bridge: EvenAppBridge) {
		this.bridge = bridge;
	}

	/** The glasses may have lost the pictures: send them once more on the next render. */
	invalidateImages(): void {
		images.invalidate();
	}

	/** A render with another layout is waiting: do not hold it back with this page's pictures. */
	interrupt(): void {
		images.interrupt();
	}

	async render(next: HudRenderState): Promise<void> {
		images.resume();
		const params = instantiateLayout(next);

		// ── Initial page creation ────────────────────────────────────
		if (!pageCreated) {
			console.log(
				`[HUD-SESSION] createStartUpPage  key=${next.layout.key}  containers=${params.containerTotalNum}`,
			);
			let created: StartUpPageCreateResult;
			try {
				created = await this.bridge.createStartUpPageContainer(new CreateStartUpPageContainer(params));
			} catch (error) {
				console.error('[HUD-SESSION] createStartUpPage threw', error);
				return;
			}
			console.log(`[HUD-SESSION] createStartUpPage result=${created}`);

			if (created === StartUpPageCreateResult.success) {
				pageCreated = true;
				remember(next);
				await images.send(this.bridge, next);
				return;
			}

			// Session takeover: the bridge already has a page (from a prior
			// module-instance before a full reload, or a stale app container).
			// Fall back to rebuild — the SDK accepts this and replaces the
			// layout with ours. This is expected after a WebView refresh.
			console.warn(
				'[HUD-SESSION] createStartUpPage returned invalid (page already exists), attempting rebuild fallback',
				layoutDiagnostic(next, { sdkResult: created }),
			);
			try {
				const ok = await this.bridge.rebuildPageContainer(new RebuildPageContainer(params));
				if (ok) {
					pageCreated = true;
					remember(next);
					await images.send(this.bridge, next);
					return;
				}
				console.error(
					'[HUD-SESSION] rebuild fallback failed, will retry on next render',
					layoutDiagnostic(next),
				);
			} catch (error) {
				console.error('[HUD-SESSION] rebuild fallback threw', error);
			}
			return;
		}

		// ── Layout swap (different container structure) ──────────────
		if (activeLayoutKey !== next.layout.key) {
			console.log(
				`[HUD-SESSION] rebuildPage  old=${activeLayoutKey}  new=${next.layout.key}  containers=${params.containerTotalNum}`,
			);
			let ok = false;
			try {
				ok = await this.bridge.rebuildPageContainer(new RebuildPageContainer(params));
			} catch (error) {
				console.error('[HUD-SESSION] rebuildPage threw', error);
			}
			if (!ok) {
				console.error(
					'[HUD-SESSION] rebuildPage failed, will retry on next render',
					layoutDiagnostic(next, { fromKey: activeLayoutKey }),
				);
				return;
			}
			// The rebuild carried every text, so the upgrades below find nothing to send.
			remember(next);
		}

		await this.applyUpgrades(next);
		await images.send(this.bridge, next);
	}

	private async applyUpgrades(next: HudRenderState): Promise<void> {
		for (const descriptor of next.layout.textDescriptors) {
			const content = next.textContents[descriptor.containerName] ?? '';
			const color = colorFor(next, descriptor);
			const name = descriptor.containerName;
			if (lastContents[name] === content && lastColors[name] === color) continue;

			const previousLength = lastContents[descriptor.containerName]?.length ?? 0;
			let ok = false;
			try {
				ok = await this.bridge.textContainerUpgrade(
					new TextContainerUpgrade({
						containerID: descriptor.containerID,
						containerName: descriptor.containerName,
						contentOffset: 0,
						contentLength: Math.max(content.length, previousLength),
						content,
						// Omitting textColor keeps the current brightness, so only a change is sent.
						...(color === undefined || color === lastColors[name] ? {} : { textColor: color }),
					}),
				);
			} catch (error) {
				console.error('[HUD-SESSION] textContainerUpgrade threw', descriptor.containerName, error);
				continue;
			}
			if (!ok) {
				console.error(
					'[HUD-SESSION] textContainerUpgrade failed',
					JSON.stringify({
						containerID: descriptor.containerID,
						containerName: descriptor.containerName,
						contentLen: content.length,
						content,
					}),
				);
				continue;
			}

			lastContents[name] = content;
			lastColors[name] = color;
		}
	}
}
