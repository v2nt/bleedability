// Runs the install scripts against a local HTTP server, with good and damaged releases, and checks
// the generated Homebrew and Scoop files. No Blood needed: a stand-in program is packed, or the
// one BLEEDABILITY_BIN names (Windows always needs a real .exe; there node.exe stands in).
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';

const packaging = fileURLToPath(new URL('..', import.meta.url));
const windows = process.platform === 'win32';
const host = windows ? 'windows-x86_64' : `${process.platform === 'darwin' ? 'macos' : 'linux'}-${process.arch === 'arm64' ? 'arm64' : 'x86_64'}`;
const work = mkdtempSync(join(tmpdir(), 'bleedability-packaging-'));
const program = windows ? 'bleedability.exe' : 'bleedability';
const files = new Map();
const asked = [];
const server = createServer((request, response) => {
  asked.push(basename(request.url));
  const body = files.get(basename(request.url));
  response.writeHead(body ? 200 : 404).end(body);
});
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const base = `http://127.0.0.1:${server.address().port}`;
after(() => {
  server.close();
  rmSync(work, { recursive: true, force: true });
});

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const stage = `bleedability-v9.8.7-${host}`;
const archive = `${stage}.${windows ? 'zip' : 'tar.gz'}`;
mkdirSync(join(work, stage));
if (process.env.BLEEDABILITY_BIN) copyFileSync(process.env.BLEEDABILITY_BIN, join(work, stage, program));
else if (windows) copyFileSync(process.execPath, join(work, stage, program));
else writeFileSync(join(work, stage, program), '#!/bin/sh\necho "bleedability 9.8.7"\n');
chmodSync(join(work, stage, program), 0o755);
// Windows has bsdtar, which writes zip; a GNU tar earlier on PATH does not.
const tar = windows ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar';
const packed = spawnSync(tar, windows ? ['-a', '-cf', archive, stage] : ['-czf', archive, stage], { cwd: work, encoding: 'utf8' });
assert.equal(packed.status, 0, packed.stderr);
const good = readFileSync(join(work, archive));
const goodSums = `${'0'.repeat(64)}  bleedability-v9.8.7-other-host.tar.gz\n${sha256(good)}  ${archive}\n`;

function serve(sums, bytes) {
  files.clear();
  asked.length = 0;
  files.set('SHA256SUMS.txt', Buffer.from(sums));
  if (bytes) files.set(archive, bytes);
}

// Windows PowerShell started from PowerShell 7 inherits its module folders first. Their Utility and
// Archive modules do not load there, which hides Get-FileHash and Expand-Archive.
const shell = {};
if (windows) {
  const modules = join(work, 'ps7 modules');
  const hidden = { 'Microsoft.PowerShell.Utility': "CmdletsToExport = @('Get-FileHash')", 'Microsoft.PowerShell.Archive': "FunctionsToExport = @('Expand-Archive')" };
  for (const [name, exported] of Object.entries(hidden)) {
    mkdirSync(join(modules, name), { recursive: true });
    writeFileSync(join(modules, name, `${name}.psd1`), `@{ ModuleVersion = '7.0.0.0'; GUID = '1da87e53-152b-403e-98dc-74d7b4d63d59'; PowerShellVersion = '7.0'; CompatiblePSEditions = @('Core'); ${exported} }\n`);
  }
  const inherited = Object.keys(process.env).find((name) => name.toLowerCase() === 'psmodulepath') ?? 'PSModulePath';
  shell[inherited] = `${modules};${process.env[inherited] ?? ''}`;
}

let count = 0;
/** Runs the installer into a new folder, or into `dir`. */
async function install({ version, dir = join(work, `to ${(count += 1)}`) } = {}) {
  const temp = join(work, `tmp${(count += 1)}`);
  mkdirSync(temp);
  const env = { ...process.env, ...shell, BLEEDABILITY_BASE_URL: base, BLEEDABILITY_INSTALL_DIR: dir, TMPDIR: temp, TEMP: temp, TMP: temp };
  const [command, args] = windows
    ? [process.env.TEST_POWERSHELL ?? 'powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(packaging, 'install.ps1'), '-InstallDir', dir, ...(version ? ['-Version', version] : [])]]
    : ['sh', [join(packaging, 'install.sh'), ...(version ? [version] : [])]];
  const child = spawn(command, args, { env });
  let output = '';
  child.stdout.on('data', (data) => (output += data));
  child.stderr.on('data', (data) => (output += data));
  const status = await new Promise((done) => child.on('close', done));
  // Ignores folders PowerShell itself makes.
  const left = readdirSync(temp).filter((name) => /^(bleedability-|tmp\.)/.test(name));
  return { status, output: output.replace(/\s+/g, ' '), dir, left };
}

function refused(result, pattern) {
  assert.notEqual(result.status, 0, result.output);
  assert.match(result.output, pattern);
  assert.equal(existsSync(join(result.dir, program)), false);
  assert.deepEqual(result.left, []);
}

test('installs, replaces an older copy and cleans up', async () => {
  serve(goodSums, good);
  const first = await install();
  assert.equal(first.status, 0, first.output);
  assert.match(first.output, /Installed .* to /);
  assert.deepEqual(readFileSync(join(first.dir, program)), readFileSync(join(work, stage, program)));
  assert.deepEqual(first.left, []);
  writeFileSync(join(first.dir, program), 'old');
  const second = await install({ dir: first.dir, version: 'v9.8.7' });
  assert.equal(second.status, 0, second.output);
  assert.notEqual(readFileSync(join(first.dir, program), 'latin1'), 'old');
  assert.deepEqual(readdirSync(first.dir), [program]);
});

test('refuses a tampered archive and keeps the installed copy', async () => {
  const bad = Buffer.from(good);
  bad[bad.length >> 1] ^= 1;
  serve(goodSums, bad);
  refused(await install(), /checksum mismatch/);
  const dir = join(work, 'kept');
  mkdirSync(dir);
  writeFileSync(join(dir, program), 'old');
  assert.notEqual((await install({ dir })).status, 0);
  assert.equal(readFileSync(join(dir, program), 'utf8'), 'old');
});

test('refuses a cut-off archive', async () => {
  serve(goodSums, good.subarray(0, good.length - 10));
  refused(await install(), /checksum mismatch/);
});

test('refuses missing, malformed, repeated and foreign checksums before downloading the archive', async () => {
  const line = `${sha256(good)}  ${archive}\n`;
  for (const sums of ['', 'not a list\n', line.slice(1), line + line, line.replace(archive, `../${archive}`), line.replace(host, 'plan9-mips')]) {
    serve(sums, good);
    refused(await install(), /SHA256SUMS\.txt lists/);
    assert.equal(asked.includes(archive), false);
  }
});

test('refuses another version than the one asked for', async () => {
  serve(goodSums, good);
  refused(await install({ version: '1.0.0' }), /wanted version 1\.0\.0/);
});

test('fails when a file is missing on the server', async () => {
  serve(goodSums, null);
  refused(await install(), /cannot download|404/);
  files.clear();
  refused(await install(), /cannot download|404/);
});

const hosts = { 'linux-x86_64': 'tar.gz', 'linux-arm64': 'tar.gz', 'macos-arm64': 'tar.gz', 'windows-x86_64': 'zip' };
const allSums = Object.entries(hosts).map(([name, ext]) => `${sha256(name)}  bleedability-v9.8.7-${name}.${ext}\n`);

function generate(sums) {
  const out = join(work, `gen${(count += 1)}`);
  writeFileSync(`${out}.txt`, sums);
  return { out, ...spawnSync(process.execPath, [join(packaging, 'generate.mjs'), '--sums', `${out}.txt`, '--out', out], { encoding: 'utf8' }) };
}

test('formula and manifest carry the checksums of the release', () => {
  // The release also lists the npm package and the install scripts.
  const others = ['bleedability-v9.8.7-npm.tgz', 'install.ps1', 'install.sh'].map((name) => `${sha256(name)}  ${name}\n`);
  const { status, stderr, out } = generate([...allSums, ...others].join(''));
  assert.equal(status, 0, stderr);
  const formula = readFileSync(join(out, 'bleedability.rb'), 'utf8');
  for (const name of ['linux-x86_64', 'linux-arm64', 'macos-arm64']) {
    const at = formula.indexOf(`/v9.8.7/bleedability-v9.8.7-${name}.tar.gz"`);
    assert.ok(at > 0, name);
    assert.match(formula.slice(at), new RegExp(`^[^\\n]*\\n\\s+sha256 "${sha256(name)}"`));
  }
  assert.match(formula, /^ +prefix\.install "THIRD-PARTY-NOTICES\.md"$/m);
  const manifest = JSON.parse(readFileSync(join(out, 'bleedability.json'), 'utf8'));
  assert.equal(manifest.version, '9.8.7');
  assert.equal(manifest.architecture['64bit'].hash, sha256('windows-x86_64'));
});

test('generation stops on a missing, repeated or mixed release', () => {
  for (const sums of ['', allSums.slice(1).join(''), allSums.join('') + allSums[0], allSums.join('').replace('v9.8.7', 'v9.8.6')]) {
    const { status, out } = generate(sums);
    assert.equal(status, 1);
    assert.equal(existsSync(out), false);
  }
});
