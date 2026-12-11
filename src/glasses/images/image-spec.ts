import type { Raster } from '../../../server/shared/art';
import type { HudImage } from '../types';

/** Describes a picture by its drawing arguments, so unchanged pictures are never redrawn or resent. */
export function imageSpec<A extends unknown[]>(draw: (...args: A) => Raster, ...args: A): HudImage {
	return { key: JSON.stringify(args), draw: () => draw(...args) };
}
