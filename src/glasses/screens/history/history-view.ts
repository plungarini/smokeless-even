import { OsEventTypeList, type EvenHubEvent } from '@evenrealities/even_hub_sdk';
import { selectActiveHistoryDay } from '../../../app/selectors';
import { appStore } from '../../../app/store';
import type { View, ViewKey } from '../../router';
import type { HudContents, HudLayoutDescriptor } from '../../types';
import { buildHistoryContents } from './history-hud';
import { HISTORY_LAYOUT } from './history-layout';

export class HistoryView implements View {
	readonly key: ViewKey = 'history';

	layout(): HudLayoutDescriptor {
		return HISTORY_LAYOUT;
	}

	contents(): HudContents {
		const state = appStore.getState();
		return buildHistoryContents({
			now: new Date(),
			dayKey: state.selectedHistoryDay,
			entries: selectActiveHistoryDay(state)?.entries ?? [],
		});
	}

	handleEvent(event: EvenHubEvent): void {
		const type = event.textEvent?.eventType ?? event.sysEvent?.eventType ?? event.listEvent?.eventType;
		if (type === OsEventTypeList.SCROLL_TOP_EVENT) {
			appStore.stepHistoryDay(-1);
			return;
		}
		if (type === OsEventTypeList.SCROLL_BOTTOM_EVENT) {
			appStore.stepHistoryDay(1);
			return;
		}
		if (type === OsEventTypeList.CLICK_EVENT || type === undefined) {
			appStore.resetHistoryDayToToday();
		}
	}
}
