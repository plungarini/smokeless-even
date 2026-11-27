import { OsEventTypeList, type EvenHubEvent } from '@evenrealities/even_hub_sdk';
import { selectLastSmokeAt } from '../../../app/selectors';
import { appStore } from '../../../app/store';
import { startHomeTimer, stopHomeTimer } from '../../home-timer';
import { scheduleRender } from '../../render-loop';
import type { View, ViewKey } from '../../router';
import type { HudLayoutDescriptor } from '../../types';
import { alignRow, centerLine, truncate } from '../../utils';
import { buildFooter, buildHeader, rootLayout } from '../shared-shell';

// body container: width 576, paddingLength 15, borderWidth 1
// inner width = 576 - 2*(15+1) = 544
const BODY_INNER_WIDTH_PX = 544;

const LAYOUT = rootLayout('home');

type VisualMode = 'idle' | 'logging' | 'success' | 'error';

interface VisualState {
	mode: VisualMode;
	message: string | null;
	todayCount: number | null;
}

function header(text: string): string {
	return centerLine(`--   ${text}   --`, BODY_INNER_WIDTH_PX);
}

function row(label: string, value: string | number): string {
	return alignRow(`• ${label}`, `${value}`, BODY_INNER_WIDTH_PX);
}

function formatSmokeFreeClock(lastSmokeAt: Date | null, now: Date): string {
	if (!lastSmokeAt) return '--:--:--';
	const deltaMs = Math.max(0, now.getTime() - lastSmokeAt.getTime());
	const totalSeconds = Math.floor(deltaMs / 1000);
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;
	return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export class HomeView implements View {
	readonly key: ViewKey = 'home';

	private visual: VisualState = { mode: 'idle', message: null, todayCount: null };
	private visualClearTimer: ReturnType<typeof setTimeout> | null = null;
	private logInFlight = false;

	layout(): HudLayoutDescriptor {
		return LAYOUT;
	}

	contents(): Record<string, string> {
		const state = appStore.getState();
		const now = new Date();
		const lastSmokeAt = selectLastSmokeAt(state);
		const timerLabel = formatSmokeFreeClock(lastSmokeAt, now);

		let body: string;
		const mode = this.visual.mode;
		if (mode === 'logging') {
			body = `\n${header('Logging smoke...')}\n\n${row('Today', '...')}\n${row('Last', '--:--:--')}`;
		} else if (mode === 'success') {
			const today = this.visual.todayCount ?? state.todayCount;
			body = `\n${header('Smoke logged')}\n\n${row('Today', today)}\n${row('Last', timerLabel)}`;
		} else if (mode === 'error') {
			const message = truncate(this.visual.message ?? 'Please try again.', 30);
			body = `\n${header('Could not log smoke')}\n\n${centerLine(message, BODY_INNER_WIDTH_PX)}\n${row('Last', timerLabel)}`;
		} else {
			body = `\n${header('Tap to add a Log')}\n\n${row('Today', state.todayCount)}\n${row('Last', timerLabel)}`;
		}

		return {
			header: buildHeader(now),
			body,
			footer: buildFooter('home'),
			shield: ' ',
		};
	}

	enter(): void {
		startHomeTimer();
	}

	exit(): void {
		stopHomeTimer();
	}

	handleEvent(event: EvenHubEvent): void {
		const type = event.textEvent?.eventType ?? event.sysEvent?.eventType;

		// Double tap (system exit) and menu selections are handled before views see the event.
		if (type === OsEventTypeList.CLICK_EVENT || type === undefined) {
			void this.triggerLogSmoke();
		}
	}

	private async triggerLogSmoke(): Promise<void> {
		if (this.logInFlight) return;
		this.logInFlight = true;
		this.setVisual({ mode: 'logging', message: null, todayCount: null });
		try {
			const result = await appStore.logSmoke();
			if (result.ok) {
				this.setVisual(
					{
						mode: 'success',
						message: null,
						todayCount: appStore.getState().todayCount,
					},
					1500,
				);
			} else {
				this.setVisual(
					{ mode: 'error', message: result.errorMessage ?? 'Could not log smoke.', todayCount: null },
					1700,
				);
			}
		} finally {
			this.logInFlight = false;
		}
	}

	private setVisual(next: VisualState, clearAfterMs?: number): void {
		if (this.visualClearTimer) {
			clearTimeout(this.visualClearTimer);
			this.visualClearTimer = null;
		}
		this.visual = next;
		scheduleRender();
		if (!clearAfterMs) return;
		this.visualClearTimer = setTimeout(() => {
			this.visualClearTimer = null;
			this.visual = { mode: 'idle', message: null, todayCount: null };
			scheduleRender();
		}, clearAfterMs);
	}
}
