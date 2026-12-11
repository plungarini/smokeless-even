import { getTextWidth } from '@evenrealities/pretext';
import { Raster } from '../../../../server/shared/art';
import { imageSpec } from '../../images';
import type { HudContents } from '../../types';
import { CONFIRM_BOX, CONFIRM_INNER_WIDTH } from './confirm-layout';
import type { Choice } from './log-confirm';

/** Text containers cannot centre, so pad with spaces. */
function centred(text: string): string {
	const spare = (CONFIRM_INNER_WIDTH - getTextWidth(text)) / 2;
	return ' '.repeat(Math.max(0, Math.floor(spare / getTextWidth(' ')))) + text;
}

const black = (width: number, height: number) => new Raster(width, height);

/** Everything the home screen shows, plus the question on top. */
export function buildConfirmContents(home: HudContents, choice: Choice): HudContents {
	const answers = choice === 'no' ? '[ No ]        Yes' : 'No        [ Yes ]';
	return {
		...home,
		textContents: {
			...home.textContents,
			confirm: [centred('Log a cigarette?'), ' ', centred(answers)].join('\n'),
		},
		images: { ...home.images, backdrop: imageSpec(black, CONFIRM_BOX.width, CONFIRM_BOX.height) },
	};
}
