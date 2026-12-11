import { appIconRaster } from '../../../../server/shared/art';
import { imageSpec } from '../../images';
import { HEADER_ICON } from './containers';

/** The header's picture. It never changes, so it is sent once per page. */
export const headerImage = () => imageSpec(appIconRaster, HEADER_ICON.width, HEADER_ICON.height);
