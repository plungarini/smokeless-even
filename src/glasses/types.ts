import type { MenuContainerProperty } from '@evenrealities/even_hub_sdk';
import type { Raster } from '../../server/shared/art';

/** One of the three root screens the HUD can display. */
export type HudRootRoute = 'home' | 'stats' | 'history';

export interface HudBox {
	containerID: number;
	containerName: string;
	xPosition: number;
	yPosition: number;
	width: number;
	height: number;
	/** Stacking order. All containers on a page must set it; values are unique. */
	zOrderIndex: number;
}

/** A single text container within a layout. */
export interface HudTextDescriptor extends HudBox {
	paddingLength?: number;
	borderWidth?: number;
	borderColor?: number;
	borderRadius?: number;
	isEventCapture?: number;
	/** Text brightness 0-4 (omit = device default 4). */
	textColor?: number;
}

export type HudImageDescriptor = HudBox;

/**
 * A layout is a stable set of containers. Different `key` values trigger a
 * full `rebuildPageContainer`; same `key` + different content is upgraded in place.
 */
export interface HudLayoutDescriptor {
	key: string;
	textDescriptors: HudTextDescriptor[];
	imageDescriptors?: HudImageDescriptor[];
	/** Contextual menu. Re-sent on every create/rebuild: omitting it on a rebuild clears it. */
	menu?: MenuContainerProperty;
}

/** A picture to show. It is drawn and sent only when `key` differs from what was sent. */
export interface HudImage {
	key: string;
	draw(): Raster;
}

/** What a screen shows right now. */
export interface HudContents {
	textContents: Record<string, string>;
	/** Brightness overrides by container name. */
	textColors?: Record<string, number>;
	images?: Record<string, HudImage>;
}

export interface HudRenderState extends HudContents {
	layout: HudLayoutDescriptor;
}
