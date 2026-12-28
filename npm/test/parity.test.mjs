// The module must answer exactly like the native program, in both modes.
// BLEEDABILITY_BIN names that program (default dist/bleedability[.exe]).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { load } from 'bleedability';

const root = fileURLToPath(new URL('../../', import.meta.url));
const bin = resolve(root, process.env.BLEEDABILITY_BIN ?? `dist/bleedability${process.platform === 'win32' ? '.exe' : ''}`);
const pages = resolve(root, 'tests/fixtures/test-pages');
const names = readdirSync(pages).filter((name) => existsSync(resolve(pages, name, 'source.html')));
const url = 'http://fakehost/test/page.html';

/** All pages through one `--stream` process. */
function native(sources, ...flags) {
  const input = Buffer.concat(sources.flatMap((source) => [Buffer.from(`${source.length} ${url}\n`), source]));
  const { status, stdout, error } = spawnSync(bin, ['--stream', ...flags], { input, maxBuffer: 1 << 30 });
  if (error) throw error;
  assert.equal(status, 0);
  const answers = [];
  for (let at = 0; at < stdout.length; ) {
    const end = stdout.indexOf(10, at);
    const [word, length] = stdout.toString('latin1', at, end).split(' ');
    assert.equal(word, 'ok');
    at = end + 1 + Number(length);
    answers.push(stdout.toString('utf8', end + 1, at));
  }
  return answers;
}

test('all fixtures are here', () => assert.equal(names.length, 130));

const sources = names.map((name) => readFileSync(resolve(pages, name, 'source.html')));
const lib = await load();
for (const compat of [false, true]) {
  const mode = compat ? ['--compat'] : [];
  test(`json, compat ${compat}`, () => {
    const expected = native(sources, '--format=json', ...mode);
    assert.equal(expected.length, names.length);
    names.forEach((name, i) => {
      assert.deepEqual(lib.extract(sources[i], { url, compat }), JSON.parse(expected[i]), name);
      assert.deepEqual(lib.extract(sources[i].toString('utf8'), { url, compat }), JSON.parse(expected[i]), `${name} as a string`);
    });
  });
  test(`text and check, compat ${compat}`, () => {
    const text = native(sources, '--format=text', ...mode);
    const check = native(sources, '--check', ...mode);
    names.forEach((name, i) => {
      assert.equal(lib.convert(sources[i], 'text', { url, compat }), text[i], name);
      assert.equal(lib.isReaderable(sources[i], { url, compat }), check[i] === 'true\n', name);
    });
  });
}
