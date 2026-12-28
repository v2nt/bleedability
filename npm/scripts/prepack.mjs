// Copies the licence files into the package and refuses to pack without a built module.
import { copyFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
if (!existsSync(here('../dist/bleedability.wasm'))) {
  console.error('npm/dist/bleedability.wasm is missing: run node npm/scripts/build-wasm.mjs');
  process.exit(1);
}
for (const name of ['LICENSE', 'THIRD-PARTY-NOTICES.md']) copyFileSync(here(`../../${name}`), here(`../${name}`));
