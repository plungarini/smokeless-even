import { readFileSync } from 'node:fs';
import app from '../../server/index';

export const read = (name: string) =>
	JSON.parse(readFileSync(new URL(`../../public/widget/${name}`, import.meta.url), 'utf8'));

export const manifest = read('manifest.json');
export const layout = read(manifest.layout);

export type Box = { containerID: number; containerName: string; xPosition: number; yPosition: number; width: number; height: number };
export type Response = Record<string, string>;

/** Config values come from SDK storage under the manifest's keys; a missing one is left out. */
export async function request(storage: Record<string, string>): Promise<Response> {
	const url = new URL(manifest.data.request.url);
	for (const [param, { from }] of Object.entries(manifest.data.request.query as Record<string, { from: string }>)) {
		const value = storage[manifest.config[from.replace('config.', '')].source.localStorage];
		if (value !== undefined) url.searchParams.set(param, value);
	}
	const response = await app.request(url.pathname + url.search, { headers: { Accept: 'application/json' } });
	if (response.status !== 200) throw new Error(`status ${response.status}`);
	return (await response.json()) as Response;
}

/** The value a container shows, resolved through responseMap and bindings as the phone does. */
export function bound(response: Response, containerName: string): string {
	const field = manifest.bindings[containerName].from.replace('data.', '');
	return response[(manifest.data.responseMap[field] as string).slice(2)]!;
}
