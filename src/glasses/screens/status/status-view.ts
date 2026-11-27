import type { HudPhase } from '../../../domain/types';
import { HUD_HEIGHT, HUD_WIDTH } from '../../constants';
import { statusMenu } from '../../menus';
import type { HudLayoutDescriptor, HudRenderState } from '../../types';
import { buildStatusBox } from '../../utils';

const STATUS_LAYOUT: HudLayoutDescriptor = {
	key: 'status',
	textDescriptors: [
		{
			containerID: 1,
			containerName: 'status',
			xPosition: 0,
			yPosition: 54,
			width: HUD_WIDTH,
			height: HUD_HEIGHT - 108,
			paddingLength: 8,
			isEventCapture: 0,
			zOrderIndex: 0,
		},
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
	],
	// Nothing to navigate yet, but the user must always be able to leave.
	menu: statusMenu(),
};

/**
 * Build the render state for non-`ready` phases. The render-loop bypasses
 * the router and calls this directly when `appStore.phase !== 'ready'`.
 */
export function buildStatusRenderState(phase: HudPhase, statusMessage: string | null): HudRenderState {
	const body =
		phase === 'onboarding'
			? [statusMessage ?? 'Open Smokeless on your phone to finish setup.']
			: phase === 'blocked'
				? [statusMessage ?? 'Please restart the app on your phone.']
				: [statusMessage ?? 'Connecting to Even and syncing your smoking history.'];
	return {
		layout: STATUS_LAYOUT,
		textContents: {
			status: buildStatusBox('Smokeless', body),
			shield: ' ',
		},
	};
}
