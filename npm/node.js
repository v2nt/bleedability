import { readFile } from 'node:fs/promises';
import { createExtractor } from './core.js';

export { BleedabilityError, createExtractor } from './core.js';

let shared;

export function load() {
  shared ??= readFile(new URL('./dist/bleedability.wasm', import.meta.url))
    .then((bytes) => WebAssembly.compile(bytes))
    .then(createExtractor)
    .catch((error) => {
      shared = undefined;
      throw error;
    });
  return shared;
}
