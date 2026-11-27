import { HUD_BORDER_RADIUS, HUD_HEIGHT, HUD_WIDTH } from '../constants';
import { menuFor } from '../menus';
import type { HudLayoutDescriptor, HudRootRoute } from '../types';

/** Header/footer are chrome: dimmed so the readings dominate. */
const CHROME_BRIGHTNESS = 2;

/**
 * Root layout, one per screen (home, stats, history).
 *
 * The contextual menu differs per screen and only changes on rebuild, so each screen has
 * its own layout key. Stacking is explicit: shield < body < header < footer.
 *
 * Container structure:
 *   0  shield  - invisible overlay, isEventCapture:1 (intentional geometry, do not change)
 *   1  header  - top bar (time + app name)
 *   2  body    - main content, isEventCapture:0 so its internal text scroller doesn't eat gestures
 *   3  footer  - tab bar
 */
export function rootLayout(view: HudRootRoute): HudLayoutDescriptor {
	return {
		key: `root-${view}`,
		textDescriptors: [
			{
				containerID: 0,
				containerName: 'shield',
				xPosition: 0,
				yPosition: 0,
				width: 0,
				height: HUD_HEIGHT,
				isEventCapture: 1,
				zOrderIndex: 0,
			},
			{
				containerID: 1,
				containerName: 'header',
				xPosition: 12,
				yPosition: 0,
				width: 200,
				height: 40,
				paddingLength: 4,
				zOrderIndex: 2,
				textColor: CHROME_BRIGHTNESS,
			},
			{
				containerID: 2,
				containerName: 'body',
				xPosition: 0,
				yPosition: 37,
				width: HUD_WIDTH,
				height: 213,
				paddingLength: 15,
				borderWidth: 1,
				borderColor: 13,
				borderRadius: HUD_BORDER_RADIUS,
				isEventCapture: 0,
				zOrderIndex: 1,
			},
			{
				containerID: 3,
				containerName: 'footer',
				xPosition: 13,
				yPosition: 251,
				width: 270,
				height: 35,
				paddingLength: 4,
				zOrderIndex: 3,
				textColor: CHROME_BRIGHTNESS,
			},
		],
		menu: menuFor(view),
	};
}

export function buildHeader(now: Date): string {
	return `${formatHeaderTime(now)}   •   Smokeless`;
}

export function buildFooter(activeRoute: HudRootRoute): string {
	const routes: HudRootRoute[] = ['home', 'stats', 'history'];
	const labels: Record<HudRootRoute, string> = {
		home: 'Home',
		stats: 'Stats',
		history: 'History',
	};
	return routes.map((route) => (route === activeRoute ? `[${labels[route]}]` : ` ${labels[route]} `)).join('      ');
}

function formatHeaderTime(now: Date): string {
	return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
