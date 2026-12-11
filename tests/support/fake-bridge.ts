import { ImageRawDataUpdateResult, StartUpPageCreateResult, type EvenAppBridge } from '@evenrealities/even_hub_sdk';

/** Records every page and image call; `failImages` makes the next sends fail. */
export function fakeBridge() {
	const calls: string[] = [];
	const state = { failImages: 0, calls };
	const bridge = {
		async createStartUpPageContainer() {
			calls.push('create');
			return StartUpPageCreateResult.success;
		},
		async rebuildPageContainer() {
			calls.push('rebuild');
			return true;
		},
		async textContainerUpgrade(update: { containerName: string }) {
			calls.push(`text:${update.containerName}`);
			return true;
		},
		async updateImageRawData(update: { containerName: string }) {
			if (state.failImages > 0) {
				state.failImages -= 1;
				calls.push(`fail:${update.containerName}`);
				return ImageRawDataUpdateResult.sendFailed;
			}
			calls.push(`image:${update.containerName}`);
			return ImageRawDataUpdateResult.success;
		},
	};
	return { bridge: bridge as unknown as EvenAppBridge, state };
}
