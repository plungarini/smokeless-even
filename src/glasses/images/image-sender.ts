import { ImageRawDataUpdate, ImageRawDataUpdateResult, type EvenAppBridge } from '@evenrealities/even_hub_sdk';
import type { HudImage, HudImageDescriptor, HudRenderState } from '../types';
import { encodePng } from './encode-png';

/** The glasses need a moment after a page is built before they accept image data. */
const SETTLE_MS = 350;

/**
 * Sends a page's pictures one at a time over BLE, only when they changed.
 * A failed send is forgotten, so the next render tries it again.
 */
export class ImageSender {
	private readonly sent = new Map<string, string>();
	private settled = false;
	private cut = false;
	private wake: (() => void) | null = null;

	constructor(private readonly settleMs = SETTLE_MS) {}

	/** Sends every picture again on the next render, e.g. when the app returns to the foreground. */
	invalidate(): void {
		this.sent.clear();
	}

	/** Call after every page create or rebuild: it empties all image containers. */
	reset(): void {
		this.sent.clear();
		this.settled = false;
	}

	/** A different page is waiting: stop sending pictures to the one on screen. */
	interrupt(): void {
		this.cut = true;
		this.wake?.();
	}

	/** Call at the start of every render: an earlier interrupt no longer applies. */
	resume(): void {
		this.cut = false;
	}

	/** Waits out the settle time, or less if interrupted. Returns whether sending may go on. */
	private async settle(): Promise<boolean> {
		if (this.settled) return true;
		await new Promise<void>((resolve) => {
			const done = () => {
				clearTimeout(timer);
				this.wake = null;
				resolve();
			};
			const timer = setTimeout(done, this.settleMs);
			this.wake = done;
		});
		this.settled = !this.cut;
		return this.settled;
	}

	async send(bridge: EvenAppBridge, { layout, images }: HudRenderState): Promise<void> {
		for (const descriptor of layout.imageDescriptors ?? []) {
			const image = images?.[descriptor.containerName];
			if (!image || this.sent.get(descriptor.containerName) === image.key) continue;
			if (this.cut || !(await this.settle())) return;
			if (await this.sendOne(bridge, descriptor, image)) this.sent.set(descriptor.containerName, image.key);
			else this.sent.delete(descriptor.containerName);
		}
	}

	private async sendOne(bridge: EvenAppBridge, descriptor: HudImageDescriptor, image: HudImage): Promise<boolean> {
		const { containerID, containerName } = descriptor;
		try {
			const result = await bridge.updateImageRawData(
				new ImageRawDataUpdate({ containerID, containerName, imageData: encodePng(image.draw()) }),
			);
			if (ImageRawDataUpdateResult.isSuccess(result)) return true;
			console.error('[HUD-SESSION] updateImageRawData failed', containerName, result);
		} catch (error) {
			console.error('[HUD-SESSION] updateImageRawData threw', containerName, error);
		}
		return false;
	}
}
