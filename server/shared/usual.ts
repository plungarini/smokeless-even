/** The usual day as a whole number of cigarettes, from the weighted daily average; null without history. */
export function usualFrom(average: number): number | null {
	return average > 0 ? Math.max(1, Math.round(average)) : null;
}
