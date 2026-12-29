import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('..', import.meta.url));

test('npm pack holds exactly the files the package needs', () => {
  const { status, stdout, stderr } = spawnSync('npm pack --dry-run --json', { cwd: here, shell: true, encoding: 'utf8' });
  assert.equal(status, 0, stderr);
  const report = JSON.parse(stdout.slice(stdout.search(/^[[{]/m)));
  const [packed] = Array.isArray(report) ? report : Object.values(report);
  assert.deepEqual(packed.files.map((file) => file.path).sort(), [
    'LICENSE', 'README.md', 'THIRD-PARTY-NOTICES.md', 'browser.js', 'core.d.ts', 'core.js',
    'dist/bleedability.wasm', 'index.d.ts', 'node.js', 'package.json', 'workerd.js',
  ]);
});

test('versions agree', () => {
  const version = (path, pattern) => readFileSync(new URL(path, import.meta.url), 'utf8').match(pattern)[1];
  const wanted = version('../../package.blood', /version: "([^"]+)"/);
  assert.equal(version('../package.json', /"version": "([^"]+)"/), wanted);
  assert.equal(version('../wasm/package.blood', /version: "([^"]+)"/), wanted);
});

test('a failed build leaves no older module behind', () => {
  const work = mkdtempSync(join(tmpdir(), 'bleedability-stale-'));
  try {
    const out = join(work, 'old.wasm');
    writeFileSync(out, 'old');
    // Without PATH there is no Blood to run.
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toUpperCase() !== 'PATH'));
    const { status } = spawnSync(process.execPath, [join(here, 'scripts/build-wasm.mjs'), '--out', out], { env: { ...env, PATH: work } });
    assert.notEqual(status, 0);
    assert.equal(existsSync(out), false);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('the package has no dependencies', () => {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  for (const kind of ['dependencies', 'peerDependencies', 'optionalDependencies']) assert.equal(manifest[kind], undefined);
});
