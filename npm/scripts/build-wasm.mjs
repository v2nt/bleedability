#!/usr/bin/env node
// Builds npm/dist/bleedability.wasm. Needs Blood 0.0.30 and clang with wasm-ld.
// Usage: node npm/scripts/build-wasm.mjs [--opt s] [--lto full] [--out FILE] [--test]
// Blood wants an exported C symbol declared in package.blood. The main package stays free of
// foreign-function access, so this puts it beside npm/wasm in a workspace under dist/.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { parseArgs } from 'node:util';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const { values } = parseArgs({
  options: {
    opt: { type: 'string', default: 's' },
    lto: { type: 'string', default: 'full' },
    out: { type: 'string', default: join(root, 'npm/dist/bleedability.wasm') },
    test: { type: 'boolean', default: false },
  },
});
const out = resolve(values.out);
// A build that fails must not leave an older module for npm pack to pick up.
rmSync(out, { force: true });
const stage = join(root, 'dist/wasm-stage');
rmSync(stage, { recursive: true, force: true });
mkdirSync(join(stage, 'core'), { recursive: true });
cpSync(join(root, 'src'), join(stage, 'core/src'), { recursive: true });
// Blood accepts the toolchain pin only at the root, so it moves from the package to the workspace.
const manifestText = readFileSync(join(root, 'package.blood'), 'utf8');
const pin = manifestText.match(/^\s*toolchain: "[^"]+"\r?\n/m)?.[0] ?? '';
writeFileSync(join(stage, 'core/package.blood'), manifestText.replace(pin, ''));
cpSync(join(root, 'npm/wasm'), join(stage, 'wasm'), { recursive: true });
cpSync(join(root, 'package.lock'), join(stage, 'package.lock'));
writeFileSync(join(stage, 'workspace.blood'), `Workspace {\n    members: ["core", "wasm"]\n${pin}}\n`);

function blood(...args) {
  const { status, error } = spawnSync('blood', args, { cwd: stage, stdio: 'inherit' });
  if (error) throw error;
  if (status !== 0) process.exit(status ?? 1);
}
blood('pkg', 'fetch');
if (values.test) {
  // Tests link a native program, whose linker does not know the WebAssembly flag.
  const manifest = join(stage, 'wasm/package.blood');
  const text = readFileSync(manifest, 'utf8');
  writeFileSync(manifest, text.replace(/^.*--allow-undefined.*\n/m, ''));
  blood('test', 'bleedability_wasm');
  writeFileSync(manifest, text);
}
mkdirSync(dirname(out), { recursive: true });
blood('build', 'bleedability_wasm', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '--opt', values.opt, '--lto', values.lto, '-o', out);
console.log(`${out}: ${statSync(out).size} bytes, ${gzipSync(readFileSync(out), { level: 9 }).length} gzipped (--opt ${values.opt} --lto ${values.lto})`);
