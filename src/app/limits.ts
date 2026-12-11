/** How long the app waits on the network before saying so. An object, so tests can shorten the waits. */
export const limits = {
	/** From the cached screen to "cannot reach your data". The load itself keeps going. */
	stallMs: 15_000,
	/** For a write to be confirmed before it is reported as not synced yet. */
	writeMs: 10_000,
};

export class SlowError extends Error {}

/** Gives up waiting on `work`; the work itself is not cancelled. */
export function withinLimit<T>(work: Promise<T>, ms: number): Promise<T> {
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => reject(new SlowError('timed out')), ms);
		Promise.resolve(work).then(resolve, reject).finally(() => clearTimeout(timer));
	});
}
