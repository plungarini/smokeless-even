/** A tiny greyscale canvas without DOM. Levels run 0 (unlit) to 15, the glasses' 16 greys. */
export class Raster {
	private readonly levels: Uint8Array;

	constructor(
		readonly width: number,
		readonly height: number,
	) {
		this.levels = new Uint8Array(width * height);
	}

	/** Lights one pixel. Overlapping shapes keep the brighter level. Outside the canvas is ignored. */
	set(x: number, y: number, level: number): void {
		if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
		const index = y * this.width + x;
		if (level > this.levels[index]!) this.levels[index] = Math.min(15, level);
	}

	rect(x: number, y: number, width: number, height: number, level: number): void {
		for (let row = Math.round(y); row < Math.round(y + height); row++) {
			for (let col = Math.round(x); col < Math.round(x + width); col++) this.set(col, row, level);
		}
	}

	/** An anti-aliased line with round ends. */
	line(ax: number, ay: number, bx: number, by: number, thickness: number, level: number): void {
		const reach = thickness / 2 + 1;
		const dx = bx - ax;
		const dy = by - ay;
		for (let y = Math.floor(Math.min(ay, by) - reach); y <= Math.max(ay, by) + reach; y++) {
			for (let x = Math.floor(Math.min(ax, bx) - reach); x <= Math.max(ax, bx) + reach; x++) {
				const px = x + 0.5 - ax;
				const py = y + 0.5 - ay;
				const t = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
				const cover = Math.min(1, thickness / 2 + 0.5 - Math.hypot(px - dx * t, py - dy * t));
				if (cover > 0) this.set(x, y, Math.round(level * cover));
			}
		}
	}

	/** Copies another raster's lit pixels, its top left corner at (x, y). */
	paste(source: Raster, x: number, y: number): void {
		const pixels = source.pixels();
		pixels.forEach((level, i) => this.set(x + (i % source.width), y + Math.floor(i / source.width), level));
	}

	/** A `width` wide slice from `x`: one picture shown across neighbouring image containers. */
	slice(x: number, width: number): Raster {
		const part = new Raster(width, this.height);
		for (let row = 0; row < this.height; row++) {
			for (let col = 0; col < width; col++) part.set(col, row, this.levels[row * this.width + x + col]!);
		}
		return part;
	}

	/** One byte per pixel (0 to 15), top row first. */
	pixels(): Uint8Array {
		return this.levels.slice();
	}
}
