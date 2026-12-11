import type { HudLayoutDescriptor } from '../../types';
import { HUD_WIDTH, imageBox, textBox } from '../shared';
import { HOME_LAYOUT } from './home-layout';

const WIDTH = 288;
const HEIGHT = 128;
const PADDING = 20;
export const CONFIRM_INNER_WIDTH = WIDTH - PADDING * 2;
/** Between the first text row and "Usual", so the box cuts no line of the right-hand column in half. */
const TOP = 100;
export const CONFIRM_BOX = { x: (HUD_WIDTH - WIDTH) / 2, y: TOP, width: WIDTH, height: HEIGHT };

const box: [number, number, number, number] = [CONFIRM_BOX.x, CONFIRM_BOX.y, WIDTH, HEIGHT];

/**
 * The home screen, unchanged, with the question stacked on top of it: a black picture over the art and the
 * bordered text above everything. The shield stays the only capture container.
 */
export const CONFIRM_LAYOUT: HudLayoutDescriptor = {
	key: 'root-home-confirm',
	textDescriptors: [
		...HOME_LAYOUT.textDescriptors,
		{ ...textBox(9, 'confirm', box), paddingLength: PADDING, borderWidth: 1, borderColor: 15, borderRadius: 8 },
	],
	imageDescriptors: [...HOME_LAYOUT.imageDescriptors!, imageBox(8, 'backdrop', box)],
	menu: HOME_LAYOUT.menu,
};
