import { menuFor } from '../../menus';
import type { HudImageDescriptor, HudLayoutDescriptor, HudRootRoute, HudTextDescriptor } from '../../types';

export const HUD_WIDTH = 576;
export const HUD_HEIGHT = 288;
export const LINE_HEIGHT = 27;
/** Brightness of labels and hints, against the full 4 of the values. */
export const DIM = 2;
export const BRIGHT = 4;

const PADDING = 4;
/**
 * One grid for every screen: pictures in the left zone, labels and values in two columns on the right,
 * with at least 48 px of empty space between the two.
 */
export const LEFT = { x: 20, width: 256 };
export const LABEL_COLUMN = { x: 320, width: 124 };
export const VALUE_COLUMN = { x: 444, width: 132 };

/** The invisible event-capture strip of the root screens. Verified on hardware: do not change. */
const SHIELD: HudTextDescriptor = {
	containerID: 0,
	containerName: 'shield',
	xPosition: 0,
	yPosition: 0,
	width: 0,
	height: HUD_HEIGHT,
	isEventCapture: 1,
	zOrderIndex: 0,
};

type Box = [x: number, y: number, width: number, height: number];

export function textBox(id: number, name: string, [x, y, width, height]: Box, textColor?: number): HudTextDescriptor {
	return {
		containerID: id,
		containerName: name,
		xPosition: x,
		yPosition: y,
		width,
		height,
		paddingLength: PADDING,
		isEventCapture: 0,
		zOrderIndex: id,
		textColor,
	};
}

export function imageBox(id: number, name: string, [x, y, width, height]: Box): HudImageDescriptor {
	return { containerID: id, containerName: name, xPosition: x, yPosition: y, width, height, zOrderIndex: id };
}

/** The app icon at 1x, in the header of every screen, level with the title. */
export const HEADER_ICON = { x: LEFT.x, y: 23, width: 24, height: 20 };
/** The title starts after the icon. */
const TITLE_X = HEADER_ICON.x + HEADER_ICON.width + 6;

export const headerIcon = (id: number) =>
	imageBox(id, 'icon', [HEADER_ICON.x, HEADER_ICON.y, HEADER_ICON.width, HEADER_ICON.height]);

export const topLine = (id: number, width = 576 - TITLE_X) =>
	textBox(id, 'top', [TITLE_X, 16, width, LINE_HEIGHT + PADDING * 2 + 1]);

/** The right-hand column: dim labels beside bright values, one line each. */
export function columns(labelId: number, valueId: number, y: number, lines: number): HudTextDescriptor[] {
	const height = lines * LINE_HEIGHT + PADDING * 2 + 1;
	return [
		textBox(labelId, 'labels', [LABEL_COLUMN.x, y, LABEL_COLUMN.width, height], DIM),
		textBox(valueId, 'values', [VALUE_COLUMN.x, y, VALUE_COLUMN.width, height]),
	];
}

/** A root screen: its own layout key (menus differ per screen) and the shield first. */
export function rootLayout(
	view: HudRootRoute,
	texts: HudTextDescriptor[],
	images: HudImageDescriptor[],
): HudLayoutDescriptor {
	return { key: `root-${view}`, textDescriptors: [SHIELD, ...texts], imageDescriptors: images, menu: menuFor(view) };
}

/** Splits groups of [label, value] rows into the two column strings, with a blank line between groups. */
export function columnContents(...groups: Array<Array<[string, string]>>): { labels: string; values: string } {
	const column = (side: 0 | 1) => groups.map((rows) => rows.map((row) => row[side]).join('\n')).join('\n \n');
	return { labels: column(0), values: column(1) };
}
