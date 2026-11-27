import { OsEventTypeList, type EvenHubEvent } from '@evenrealities/even_hub_sdk';
import { selectHudStatsSummaries } from '../../../app/selectors';
import { appStore } from '../../../app/store';
import type { View, ViewKey } from '../../router';
import type { HudLayoutDescriptor } from '../../types';
import { centerLine, padToWidth } from '../../utils';
import { buildFooter, buildHeader, rootLayout } from '../shared-shell';

const BODY_INNER_WIDTH_PX = 544;

const LAYOUT = rootLayout('stats');

export class StatsView implements View {
	readonly key: ViewKey = 'stats';
	layout(): HudLayoutDescriptor {
		return LAYOUT;
	}

	contents(): Record<string, string> {
		const state = appStore.getState();
		const summaries = selectHudStatsSummaries(state);
		const stats = summaries[state.statsPeriod];
		const period = stats.period;

		// For year: slice to 6 months around the current month (same as legacy).
		const now = new Date();
		let series = stats.series;
		if (period === 'year') {
			const currMonth = now.getMonth();
			const range = currMonth <= 5 ? 0 : currMonth - 5;
			series = series.slice(range, range + 6);
		}

		const itemsPerLine = 4;
		const cellWidthPx = Math.floor(BODY_INNER_WIDTH_PX / itemsPerLine);
		const lines: string[] = [];
		for (let i = 0; i < series.length; i += itemsPerLine) {
			const row = series.slice(i, i + itemsPerLine);
			lines.push(row.map((item) => padToWidth(`• ${item.label}: ${item.count}`, cellWidthPx)).join(''));
		}
		const gridText = lines.join('\n');
		const title = centerLine(`[${period.toUpperCase()}]   ${stats.totalSmoked} smoked`, BODY_INNER_WIDTH_PX);
		const avgLine = centerLine(
			`-- Average: ${Math.round(stats.weightedAverage)}/day   (${stats.averageIntervalLabel}) --`,
			BODY_INNER_WIDTH_PX,
		);
		const body = `${title}\n\n${avgLine}\n\n${gridText}`;

		return {
			header: buildHeader(now),
			body,
			footer: buildFooter('stats'),
			shield: ' ',
		};
	}

	handleEvent(event: EvenHubEvent): void {
		const type = event.textEvent?.eventType ?? event.sysEvent?.eventType;
		if (type === OsEventTypeList.CLICK_EVENT || type === undefined) {
			appStore.cycleStatsPeriod();
		}
	}
}
