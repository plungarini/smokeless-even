const pad = (value: number) => String(value).padStart(2, '0');

/** Compact duration: "45m", "3h 12m", "2d 4h". */
export function formatShortDuration(totalSeconds: number): string {
	const minutes = Math.floor(Math.max(0, totalSeconds) / 60);
	if (minutes < 60) return `${minutes}m`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours}h ${minutes % 60}m`;
	return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

/** Running clock: "02:14:33". Hours keep growing past a day. */
export function formatClockDuration(totalSeconds: number): string {
	const seconds = Math.floor(Math.max(0, totalSeconds));
	return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
}
