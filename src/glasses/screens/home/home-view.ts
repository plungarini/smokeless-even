import { OsEventTypeList, type EvenHubEvent } from '@evenrealities/even_hub_sdk';
import { selectLastSmokeAt, selectWeightedAverage } from '../../../app/selectors';
import { appStore } from '../../../app/store';
import { selectCessation } from '../../../domain/cessation';
import { startHomeTimer, stopHomeTimer } from '../../home-timer';
import { scheduleRender } from '../../render-loop';
import type { View, ViewKey } from '../../router';
import type { HudContents, HudLayoutDescriptor } from '../../types';
import { buildConfirmContents } from './confirm-hud';
import { CONFIRM_LAYOUT } from './confirm-layout';
import { buildHomeContents, type HomeMode } from './home-hud';
import { HOME_LAYOUT } from './home-layout';
import { LogConfirm } from './log-confirm';

interface VisualState {
	mode: HomeMode;
	message: string | null;
}

export class HomeView implements View {
	readonly key: ViewKey = 'home';

	private visual: VisualState = { mode: 'idle', message: null };
	private visualClearTimer: ReturnType<typeof setTimeout> | null = null;
	private logInFlight = false;
	private readonly confirm = new LogConfirm(() => scheduleRender());

	layout(): HudLayoutDescriptor {
		return this.confirm.choice ? CONFIRM_LAYOUT : HOME_LAYOUT;
	}

	contents(): HudContents {
		const home = this.homeContents();
		return this.confirm.choice ? buildConfirmContents(home, this.confirm.choice) : home;
	}

	private homeContents(): HudContents {
		const state = appStore.getState();
		const now = new Date();
		const lastSmokeAt = selectLastSmokeAt(state);
		return buildHomeContents({
			now,
			todayCount: state.todayCount,
			lastSmokeAt,
			average: selectWeightedAverage(state),
			cessation: selectCessation(state.userDocument, lastSmokeAt, now),
			syncing: state.phase === 'cached',
			...this.visual,
		});
	}

	enter(): void {
		startHomeTimer();
	}

	exit(): void {
		stopHomeTimer();
		this.confirm.close();
	}

	/** Closes the question without logging. Returns whether it was open. */
	dismiss(): boolean {
		const wasOpen = this.confirm.close();
		if (wasOpen) scheduleRender();
		return wasOpen;
	}

	handleEvent(event: EvenHubEvent): void {
		// Other events (audio and the like) carry none of these and must not count as a tap.
		const source = event.textEvent ?? event.sysEvent ?? event.listEvent;
		if (!source) return;
		const type = source.eventType;

		if (type === OsEventTypeList.SCROLL_TOP_EVENT || type === OsEventTypeList.SCROLL_BOTTOM_EVENT) {
			if (this.confirm.toggle()) scheduleRender();
			return;
		}
		// Double tap (system exit) and menu selections are handled before views see the event.
		if (type === OsEventTypeList.CLICK_EVENT || type === undefined) this.tap();
	}

	/** A tap asks first; a second tap answers with whatever is selected. */
	private tap(): void {
		const choice = this.confirm.choice;
		if (choice) {
			this.dismiss();
			if (choice === 'yes') void this.triggerLogSmoke();
			return;
		}
		if (this.logInFlight || appStore.getState().phase !== 'ready') return;
		this.confirm.open();
		scheduleRender();
	}

	private async triggerLogSmoke(): Promise<void> {
		if (this.logInFlight) return;
		this.logInFlight = true;
		this.setVisual({ mode: 'logging', message: null });
		try {
			const result = await appStore.logSmoke();
			if (result.ok) {
				this.setVisual({ mode: 'success', message: null }, 1500);
			} else {
				this.setVisual({ mode: 'error', message: result.errorMessage ?? null }, 1700);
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
			this.visual = { mode: 'idle', message: null };
			scheduleRender();
		}, clearAfterMs);
	}
}
