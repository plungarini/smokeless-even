declare module 'upng-js' {
	const UPNG: {
		encode(frames: ArrayBufferLike[], width: number, height: number, colors: number): ArrayBuffer;
		decode(buffer: ArrayBufferLike): { width: number; height: number };
		toRGBA8(image: { width: number; height: number }): ArrayBuffer[];
	};
	export default UPNG;
}
