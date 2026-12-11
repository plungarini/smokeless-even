const DAY_MS = 24 * 60 * 60 * 1000;

function pad(value: number): string {
	return String(value).padStart(2, '0');
}

export function startOfDay(date: Date): Date {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
	const next = new Date(date);
	next.setDate(next.getDate() + days);
	return next;
}

export function diffCalendarDays(later: Date, earlier: Date): number {
	return Math.round((startOfDay(later).getTime() - startOfDay(earlier).getTime()) / DAY_MS);
}

export function toDayKey(date: Date): string {
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toMonthKey(date: Date): string {
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

export function parseDayKey(key: string): Date {
	const [year, month, day] = key.split('-').map(Number);
	return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function parseMonthKey(key: string): Date {
	const [year, month] = key.split('-').map(Number);
	return new Date(year, (month ?? 1) - 1, 1);
}

export function formatTimerClock(date: Date | null, now = new Date()): string {
	if (!date) return '--:--:--';
	const deltaMs = Math.max(0, now.getTime() - date.getTime());
	const totalSeconds = Math.floor(deltaMs / 1000);
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;
	return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function formatDurationClock(durationMs: number | null): string {
	if (durationMs === null) return '--:--:--';
	const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;
	return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function formatLongDate(date: Date): string {
	return date.toLocaleDateString([], {
		day: 'numeric',
		month: 'numeric',
		year: 'numeric',
	});
}

export function formatTime(date: Date): string {
	return date.toLocaleTimeString([], {
		hour: '2-digit',
		minute: '2-digit',
	});
}

export function toDateInputValue(date: Date): string {
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toTimeInputValue(date: Date): string {
	return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function combineDateAndTime(dateValue: string, timeValue: string): Date {
	const [year, month, day] = dateValue.split('-').map(Number);
	const [hours, minutes] = timeValue.split(':').map(Number);
	return new Date(year, (month ?? 1) - 1, day ?? 1, hours ?? 0, minutes ?? 0, 0, 0);
}
