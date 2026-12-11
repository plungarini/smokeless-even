/** The "Log a cigarette?" question: whether it is open, which answer is selected, and when it lapses. */
export type Choice = 'no' | 'yes';

export const CONFIRM_TIMEOUT_MS = 10_000;
/** One swipe may arrive as more than one scroll event: toggle once. */
export const SWIPE_COOLDOWN_MS = 300;

export class LogConfirm {
	private selected: Choice | null = null;
	private timer: ReturnType<typeof setTimeout> | null = null;
	private toggledAt = 0;

	constructor(private readonly onLapse: () => void) {}

	/** The selected answer, or null while the question is closed. */
	get choice(): Choice | null {
		return this.selected;
	}

	/** Always starts on "no", so a stray second tap logs nothing. */
	open(): void {
		this.selected = 'no';
		this.toggledAt = 0;
		this.arm();
	}

	toggle(): boolean {
		const now = Date.now();
		if (this.selected === null || now - this.toggledAt < SWIPE_COOLDOWN_MS) return false;
		this.toggledAt = now;
		this.selected = this.selected === 'no' ? 'yes' : 'no';
		this.arm();
		return true;
	}

	/** Returns whether it was open. */
	close(): boolean {
		const wasOpen = this.selected !== null;
		this.selected = null;
		if (this.timer) clearTimeout(this.timer);
		this.timer = null;
		return wasOpen;
	}

	private arm(): void {
		if (this.timer) clearTimeout(this.timer);
		this.timer = setTimeout(() => {
			this.close();
			this.onLapse();
		}, CONFIRM_TIMEOUT_MS);
	}
}
