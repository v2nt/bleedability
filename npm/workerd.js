// Workers may not compile bytes at run time, but an imported .wasm file is a compiled module.
import module from './dist/bleedability.wasm';
import { createExtractor } from './core.js';

export { BleedabilityError, createExtractor } from './core.js';

let shared;

export async function load() {
  shared ??= createExtractor(module);
  return shared;
}
