import { bridgeStorageSet } from '../services/bridge-storage';
import { selectLastSmokeAt, selectWeightedAverage } from './selectors';
import { SNAPSHOT_KEY, type HomeSnapshot } from './snapshot';
import { appStore, type AppState } from './store';

type Write = (key: string, value: string) => Promise<void>;

/** The snapshot of a state with real data, or '' when there is nothing to keep. Null: leave it alone. */
function snapshotOf(state: AppState): string | null {
	// Signed out.
	if (state.phase === 'onboarding') return '';
	const { authMode, evenUser, canonicalUid, userDocument } = state;
	if (state.phase !== 'ready' || !authMode || !evenUser || !canonicalUid || !state.todayCountLoaded) return null;
	// All data was just deleted.
	if (!userDocument) return '';
	const known = state.recentCountsLoaded || state.snapshotAverage !== null;
	const max = userDocument.todayMaxCessation;
	const snapshot: HomeSnapshot = {
		version: 1,
		mode: authMode,
		evenUid: evenUser.uid,
		uid: canonicalUid,
		day: state.today,
		todayCount: state.todayCount,
		lastSmokeAt: selectLastSmokeAt(state)?.getTime() ?? null,
		longestEver: userDocument.longestEverCessation,
		todayMax: max?.lastUpdated ? { value: max.value, at: max.lastUpdated.getTime() } : null,
		average: known ? selectWeightedAverage(state) : null,
	};
	return JSON.stringify(snapshot);
}

/** Keeps the stored snapshot in step with the real data, writing only when it changes. */
export function createSnapshotMirror(write: Write): (state: AppState) => void {
	let written: string | null = null;
	return (state) => {
		const next = snapshotOf(state);
		if (next === null || next === written) return;
		written = next;
		void write(SNAPSHOT_KEY, next).catch((error) => {
			written = null;
			console.warn('[Smokeless] snapshot write failed', error);
		});
	};
}

let started = false;

export function startSnapshotMirror(): void {
	if (started) return;
	started = true;
	const mirror = createSnapshotMirror(bridgeStorageSet);
	appStore.subscribe(() => mirror(appStore.getState()));
}
