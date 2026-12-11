import { useAppSelector } from '../../../../app/hooks/useAppSelector';
import { useClock } from '../../../../app/hooks/useClock';
import { selectCessation } from '../../../../domain/cessation';
import { formatDurationClock, formatTimerClock } from '../../../../lib/time';
import { formatShortDate } from '../../lib/history-calendar';
import { AppShell } from '../components/AppShell';
import { BottomTabBar } from '../components/BottomTabBar';
import { PageHeader } from '../components/PageHeader';
import { HomePage } from './HomePage';

/** Home with last session's numbers, shown while the real ones load. Nothing can be changed. */
export function CachedHome() {
	const todayCount = useAppSelector((s) => s.todayCount);
	const lastSmokeAt = useAppSelector((s) => s.lastSmokeAt);
	const userDocument = useAppSelector((s) => s.userDocument);
	const now = useClock();
	const cessation = selectCessation(userDocument, lastSmokeAt, now);

	return (
		<AppShell>
			<PageHeader title="Today's record" subtitle={formatShortDate(now)} />
			<div className="min-h-0 flex-1 overflow-y-auto overflow-x-visible px-4 pb-32">
				<HomePage
					todayCount={todayCount}
					todayLongestCessationLabel={formatDurationClock(cessation.todaySeconds * 1000)}
					longestEverCessationLabel={formatDurationClock(cessation.everSeconds * 1000)}
					timerLabel={formatTimerClock(lastSmokeAt, now)}
					countBump={false}
					mutating={false}
					syncing
					onAddSmoke={() => {}}
				/>
			</div>
			<BottomTabBar activeTab="home" disabled onChange={() => {}} />
		</AppShell>
	);
}
