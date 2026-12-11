import type { HudPhase } from '../../../domain/types';
import type { HudLayoutDescriptor, HudRenderState } from '../../types';
import { HUD_HEIGHT, HUD_WIDTH, headerIcon, headerImage, textBox, topLine } from '../shared';
import { centredMessage } from './centred-message';

export const MESSAGE_PANEL = { x: 80, y: 72, width: 416, height: 159, padding: 12 };

const { x, y, width, height, padding } = MESSAGE_PANEL;

export const STATUS_LAYOUT: HudLayoutDescriptor = {
	key: 'status',
	textDescriptors: [
		topLine(0),
		// The full-screen capture shield of the status screens. Verified on hardware: do not change.
		{
			containerID: 2,
			containerName: 'shield',
			xPosition: 0,
			yPosition: 0,
			width: HUD_WIDTH,
			height: HUD_HEIGHT,
			paddingLength: 4,
			isEventCapture: 1,
			zOrderIndex: 1,
		},
		{ ...textBox(3, 'message', [x, y, width, height]), paddingLength: padding, borderWidth: 1, borderColor: 15, borderRadius: 8 },
	],
	imageDescriptors: [headerIcon(4)],
};

type StatusPhase = Exclude<HudPhase, 'ready' | 'cached'>;

const STATUS: Record<StatusPhase, { title: string; fallback: string }> = {
	booting: { title: 'Connecting', fallback: 'Connecting to Even and syncing your smoking history.' },
	onboarding: { title: 'Setup', fallback: 'Open Smokeless on your phone to finish setup.' },
	blocked: { title: 'Paused', fallback: 'Please restart the app on your phone.' },
};

/**
 * Build the render state for non-`ready` phases. The render-loop bypasses
 * the router and calls this directly when `appStore.phase !== 'ready'`.
 */
export function buildStatusRenderState(phase: HudPhase, statusMessage: string | null): HudRenderState {
	const { title, fallback } = STATUS[phase === 'ready' || phase === 'cached' ? 'booting' : phase];
	const message = (statusMessage ?? fallback).slice(0, 140);
	return {
		layout: STATUS_LAYOUT,
		textContents: {
			shield: ' ',
			top: `Smokeless · ${title}`,
			message: centredMessage(message, width - padding * 2, height - padding * 2),
		},
		images: { icon: headerImage() },
	};
}
