import { ImageContainerProperty, TextContainerProperty } from '@evenrealities/even_hub_sdk';
import type { HudRenderState } from './types';

/** The SDK caps startup and rebuild text at 1000 characters. */
const CONTENT_LIMIT = 950;

/** Turns a render state into the parameters of a page create or rebuild. */
export function instantiateLayout({ layout, textContents, textColors }: HudRenderState) {
	const images = layout.imageDescriptors ?? [];
	return {
		containerTotalNum: layout.textDescriptors.length + images.length,
		textObject: layout.textDescriptors.map(
			(descriptor) =>
				new TextContainerProperty({
					...descriptor,
					textColor: textColors?.[descriptor.containerName] ?? descriptor.textColor,
					content: (textContents[descriptor.containerName] ?? ' ').slice(0, CONTENT_LIMIT),
				}),
		),
		imageObject: images.map((descriptor) => new ImageContainerProperty(descriptor)),
		// Always forwarded: a rebuild without menuObject would clear the menu.
		menuObject: layout.menu,
	};
}
