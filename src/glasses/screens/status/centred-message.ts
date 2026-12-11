import { getTextWidth } from '@evenrealities/pretext';
import { LINE_HEIGHT } from '../shared';

/** Spare pixels per line, so the glasses never wrap a line a second time. */
const SLACK = 8;

/** Wraps and centres a message in a box, with spaces and blank lines: text containers cannot centre. */
export function centredMessage(message: string, width: number, height: number): string {
	const lines = balanced(message, width - SLACK).slice(0, Math.floor(height / LINE_HEIGHT));
	const above = Math.floor((height / LINE_HEIGHT - lines.length) / 2);
	const pad = (line: string) => ' '.repeat(Math.max(0, Math.floor((width - getTextWidth(line)) / 2 / getTextWidth(' ')))) + line;
	return [...Array<string>(above).fill(' '), ...lines.map(pad)].join('\n');
}

/** The narrowest wrap with no more lines than the widest, so no word is left on its own. */
function balanced(message: string, width: number): string[] {
	let best = wrap(message, width);
	for (let narrower = width - 8; narrower > width / 2; narrower -= 8) {
		const lines = wrap(message, narrower);
		if (lines.length > best.length) break;
		best = lines;
	}
	return best;
}

function wrap(message: string, width: number): string[] {
	const lines: string[] = [];
	let line = '';
	for (const word of message.split(/\s+/).filter(Boolean)) {
		const joined = line ? `${line} ${word}` : word;
		if (getTextWidth(joined) <= width) {
			line = joined;
			continue;
		}
		if (line) lines.push(line);
		line = '';
		// A word wider than the box (a settings key, say) is broken where it overflows.
		for (const char of word) {
			if (getTextWidth(line + char) > width) {
				lines.push(line);
				line = '';
			}
			line += char;
		}
	}
	return line ? [...lines, line] : lines;
}
