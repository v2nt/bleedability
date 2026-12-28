import { createExtractor } from './core.js';

export { BleedabilityError, createExtractor } from './core.js';

let shared;

async function compile() {
  const response = await fetch(new URL('./dist/bleedability.wasm', import.meta.url));
  if (!response.ok) throw new Error(`cannot load bleedability.wasm: HTTP ${response.status}`);
  // compileStreaming refuses servers that do not send application/wasm.
  if (response.headers.get('content-type')?.split(';')[0].trim() === 'application/wasm') return WebAssembly.compileStreaming(response);
  return WebAssembly.compile(await response.arrayBuffer());
}

export function load() {
  shared ??= compile()
    .then(createExtractor)
    .catch((error) => {
      shared = undefined;
      throw error;
    });
  return shared;
}
