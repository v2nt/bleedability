import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { BleedabilityError, createExtractor, load } from 'bleedability';

const module = new WebAssembly.Module(readFileSync(new URL('../dist/bleedability.wasm', import.meta.url)));
const lib = await load();
const words = 'Rivers carry water from the hills to the sea, and they shape the land on the way. ';
const page = `<html><head><title>A page about rivers</title></head><body><article><p>${words.repeat(10)}<a href="more">More</a></p><p><img src="r.png" alt="A river"></p></article></body></html>`;

/** Creates an extractor and collects the instances it makes. */
function watched(from) {
  const made = [];
  const Original = WebAssembly.Instance;
  const extractor = createExtractor(from);
  const wrap = (run) => (...args) => {
    WebAssembly.Instance = function (...rest) {
      const instance = new Original(...rest);
      made.push(instance);
      return instance;
    };
    try {
      return run(...args);
    } finally {
      WebAssembly.Instance = Original;
    }
  };
  return { made, extract: wrap(extractor.extract), isReaderable: wrap(extractor.isReaderable) };
}

test('extract, convert and isReaderable', async () => {
  const article = lib.extract(page, { url: 'https://example.org/a/' });
  assert.equal(article.ok, true);
  assert.equal(article.title, 'A page about rivers');
  assert.equal(article.byline, null);
  assert.match(article.content, /href="https:\/\/example\.org\/a\/more"/);
  assert.equal(article.length, article.textContent.length);
  assert.equal(lib.convert(page, 'markdown', { url: 'https://example.org/a/' }), lib.extract(page, { url: new URL('https://example.org/a/') }).markdown);
  assert.match(lib.convert(page, 'text'), /^Rivers/);
  assert.equal(lib.isReaderable(page), true);
  assert.equal(lib.isReaderable('<p>Short.</p>'), false);
  assert.equal(lib.isReaderable('<p>Short.</p>', { minContentLength: 1, minScore: 0, compat: true }), true);
  assert.equal(await load(), lib);
});

test('options reach the extractor', () => {
  assert.match(lib.extract(page).content, /<img/);
  assert.doesNotMatch(lib.extract(page, { images: false }).content, /<img/);
  const marked = page.replace('<p>', '<p class="lead other">');
  assert.doesNotMatch(lib.extract(marked).content, /lead/);
  assert.match(lib.extract(marked, { classesToPreserve: ['lead'] }).content, /class="lead"/);
  assert.match(lib.extract(marked, { keepClasses: true }).content, /class="lead other"/);
  assert.equal(lib.extract(page, { linkDensityModifier: -0.1, topCandidates: 3, charThreshold: 0, videoHosts: ['v.example'], jsonLd: false, url: undefined }).ok, true);
});

test('strings and bytes', () => {
  const text = page.replace('Rivers', '\u{1F30A} Flüsse, 川');
  assert.deepEqual(lib.extract(new TextEncoder().encode(text)), lib.extract(text));
  assert.deepEqual(lib.extract(new TextEncoder().encode(text).buffer), lib.extract(text));
  // A string is decoded already: neither its <meta> nor a header can change that.
  const declared = text.replace('<head>', '<head><meta charset="windows-1251">');
  assert.deepEqual(lib.extract(declared, { charset: 'windows-1251' }).textContent, lib.extract(text).textContent);
  const cyrillic = Buffer.concat([Buffer.from(`<title>x</title><article><p>${words.repeat(8)}`), Buffer.from([0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2])]);
  assert.match(lib.extract(cyrillic, { charset: 'windows-1251' }).textContent, /Привет$/);
  assert.match(lib.extract(`<article><p>${words.repeat(8)}\ud800 end`).textContent, /\ufffd end/);
  const warnings = [];
  lib.extract(cyrillic, { onWarning: (line) => warnings.push(line) });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /^no charset declared/);
});

test('empty and broken pages give an article that is not ok', () => {
  for (const html of ['', '<!--', '\0', '<p', new Uint8Array(0), new Uint8Array([0xff, 0xfe])]) {
    assert.equal(lib.extract(html).ok, false);
    assert.equal(lib.convert(html, 'markdown'), '');
  }
});

test('wrong arguments throw', () => {
  for (const html of [undefined, null, 5, {}, ['a']]) assert.throws(() => lib.extract(html), TypeError);
  for (const options of [null, 5, { nope: 1 }, { toString: 1 }, { url: 5 }, { url: 'a\0--compat' }, { compat: 'yes' }, { images: 1 }, { maxBytes: -1 }, { maxBytes: 1.5 }, { topCandidates: 0 }, { linkDensityModifier: NaN }, { classesToPreserve: 'a' }, { format: 'json' }]) {
    assert.throws(() => lib.extract(page, options), TypeError, JSON.stringify(options));
  }
  assert.throws(() => lib.extract(Buffer.from(page), { charset: 'no-such' }), /unknown charset/);
  assert.throws(() => lib.convert(page, 'pdf'), TypeError);
  assert.throws(() => lib.isReaderable(page, { charThreshold: 5 }), TypeError);
});

test('refused pages throw an error with a code', () => {
  const code = (expected) => (error) => error instanceof BleedabilityError && error.code === expected;
  assert.throws(() => lib.extract(page, { maxBytes: 10 }), code('limit'));
  assert.throws(() => lib.extract(page, { maxNodes: 3 }), code('limit'));
  assert.throws(() => lib.isReaderable(page, { maxElements: 2 }), code('limit'));
  assert.throws(() => lib.extract('%PDF-1.7 '), code('input'));
  assert.equal(lib.extract(page).ok, true);
});

test('repeated calls do not grow memory', () => {
  const { made, extract } = watched(module);
  const html = readFileSync(new URL('../../tests/fixtures/test-pages/001/source.html', import.meta.url), 'utf8');
  const size = () => made.at(-1).exports.memory.buffer.byteLength;
  for (let i = 0; i < 20; i++) extract(html);
  const settled = size();
  for (let i = 0; i < 1000; i++) extract(html, i % 2 ? { compat: true } : {});
  assert.equal(made.length, 1);
  assert.equal(size(), settled);
});

test('an instance that grew for a huge page is dropped', () => {
  const { made, extract } = watched(module);
  const huge = `<article>${`<p>${words}</p>`.repeat(60000)}</article>`;
  assert.equal(extract(huge).ok, true);
  assert.ok(made[0].exports.memory.buffer.byteLength > 64 * 1024 * 1024);
  extract(page);
  extract(page);
  assert.equal(made.length, 2);
});

test('a trapped instance is replaced', () => {
  // Answers "true" on its first call and traps on its second:
  //   static int calls; int run(...) { if (++calls == 2) __builtin_trap(); reply("true\n", 5, "", 0); return 0; }
  const stub = new WebAssembly.Module(Buffer.from('AGFzbQEAAAABGwRgBH9/f38AYAJ/fwF/YAJ/fwBgBH9/f38BfwIaAQNlbnYSYmxlZWRhYmlsaXR5X3JlcGx5AAADBAMBAgMEBQFwAQEBBQMBAAEHOAQGbWVtb3J5AgALYmxvb2RfYWxsb2MAAQpibG9vZF9mcmVlAAIQYmxlZWRhYmlsaXR5X3J1bgADCkwDCABBkIiAgAALAgALPgEBf0EAQQAoApCQgIAAQQFqIgQ2ApCQgIAAAkAgBEECRw0AAAtBgIiAgABBBUGFiICAAEEAEICAgIAAQQALCw0BAEGACAsGdHJ1ZQoA', 'base64'));
  const { made, isReaderable } = watched(stub);
  const trapped = (error) => error.code === 'trap' && error.cause instanceof WebAssembly.RuntimeError;
  assert.equal(isReaderable('a'), true);
  assert.throws(() => isReaderable('a'), trapped);
  // A reused instance would be at its third call here and never trap again.
  assert.equal(isReaderable('a'), true);
  assert.throws(() => isReaderable('a'), trapped);
  assert.equal(made.length, 2);
});

test('a buffer from another realm is read, and onWarning must be a function', () => {
  const foreign = runInNewContext('new ArrayBuffer(size)', { size: Buffer.byteLength(page) });
  assert.equal(foreign instanceof ArrayBuffer, false);
  new Uint8Array(foreign).set(Buffer.from(page));
  assert.equal(lib.extract(foreign).textContent, lib.extract(page).textContent);
  assert.throws(() => lib.extract(page, { onWarning: 'log' }), /onWarning must be a function/);
});
