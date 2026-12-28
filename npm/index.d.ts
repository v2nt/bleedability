import type { Extractor } from './core.js';

export * from './core.js';

/** Loads the WebAssembly module once; later calls return the same extractor. */
export function load(): Promise<Extractor>;
