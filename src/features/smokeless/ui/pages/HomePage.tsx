import { Card } from 'even-toolkit/web/card';
import { IcEditAdd } from 'even-toolkit/web/icons/svg-icons';
import { glassCardClass, plusFabClass } from '../styles';

export function HomePage({
	todayCount,
	todayLongestCessationLabel,
	longestEverCessationLabel,
	timerLabel,
	countBump,
	mutating,
	syncing = false,
	onAddSmoke,
}: {
	todayCount: number;
	todayLongestCessationLabel: string;
	longestEverCessationLabel: string;
	timerLabel: string;
	countBump: boolean;
	mutating: boolean;
	/** Cached numbers are on screen: logging waits for the real ones. */
	syncing?: boolean;
	onAddSmoke: () => void;
}) {
	const busy = mutating || syncing;
	return (
		<div className="flex flex-col gap-4 pb-4">
			<Card padding="default" className={`${glassCardClass} rounded-[34px] px-6 py-6`}>
				<div className="flex flex-col gap-8">
					<div className="grid gap-6">
						<div>
							<div className="text-detail uppercase tracking-[0.38em] text-text-dim">Since last smoking</div>
							<div className="mt-3 text-[4rem] font-semibold leading-none tracking-[-0.04em] text-text">
								{timerLabel}
							</div>
						</div>
						<div>
							<div className="text-detail uppercase tracking-[0.38em] text-text-dim">Longest cessation</div>
							<div className="mt-3 text-[3.6rem] font-semibold leading-none tracking-[-0.04em] text-text">
								{todayLongestCessationLabel}
							</div>
							<div className="mt-4 text-detail uppercase tracking-[0.24em] text-text-dim">Longest ever record</div>
							<div className="mt-2 text-[2.5rem] font-semibold leading-none tracking-[-0.03em] text-text">
								{longestEverCessationLabel}
							</div>
						</div>
					</div>

					<div className="mt-2 flex items-end justify-between gap-4">
						<div className="flex flex-col items-center gap-2">
							<button
								type="button"
								className={`${plusFabClass} ${busy ? 'opacity-40' : ''}`}
								disabled={busy}
								onClick={onAddSmoke}
								aria-label={syncing ? 'Syncing your data…' : mutating ? 'Logging smoke…' : 'Log smoke'}
							>
								{busy ? (
									<svg
										className="size-8 animate-spin"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										strokeWidth="2"
									>
										<path d="M21 12a9 9 0 1 1-6.219-8.56" />
									</svg>
								) : (
									<IcEditAdd className="size-17 translate-y-0.75" />
								)}
							</button>
							{busy && (
								<span className="text-[11px] font-medium text-text-dim">{syncing ? 'Syncing…' : 'Saving…'}</span>
							)}
						</div>
						<div className="text-right">
							<div className="text-detail uppercase tracking-[0.34em] text-text-dim">Smoked today</div>
							<div
								className={`mt-1 font-[DM_Serif_Display] text-[8.5rem] leading-[0.9] tracking-[-0.06em] text-text ${countBump ? 'ember-bump' : ''}`}
							>
								{todayCount}
							</div>
						</div>
					</div>
				</div>
			</Card>
		</div>
	);
}
