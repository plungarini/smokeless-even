import { OsEventTypeList, type EvenHubEvent } from '@evenrealities/even_hub_sdk';
import { selectHudStatsSummaries } from '../../../app/selectors';
import { appStore } from '../../../app/store';
import type { View, ViewKey } from '../../router';
import type { HudContents, HudLayoutDescriptor } from '../../types';
import { buildStatsContents, seriesWindow } from './stats-hud';
import { STATS_LAYOUT } from './stats-layout';

export class StatsView implements View {
	readonly key: ViewKey = 'stats';

	layout(): HudLayoutDescriptor {
		return STATS_LAYOUT;
	}

	contents(): HudContents {
		const state = appStore.getState();
		const stats = selectHudStatsSummaries(state)[state.statsPeriod];
		const now = new Date();
		const series = seriesWindow(stats.series, stats.period, now.getMonth());

		return buildStatsContents({
			period: stats.period,
			totalSmoked: stats.totalSmoked,
			perDay: stats.weightedAverage,
			intervalMinutes: stats.averageIntervalMinutes,
			series: series.map(({ label, count, isCurrent }) => ({ label, count, current: isCurrent })),
		});
	}

	handleEvent(event: EvenHubEvent): void {
		const type = event.textEvent?.eventType ?? event.sysEvent?.eventType;
		if (type === OsEventTypeList.CLICK_EVENT || type === undefined) {
			appStore.cycleStatsPeriod();
		}
	}
}
