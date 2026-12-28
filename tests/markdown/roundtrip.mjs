// node tests/markdown/roundtrip.mjs --bin EXE [--min-text-f1 N] [--show NAME]
import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';

const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1]; };
const bin = resolve(arg('--bin') ?? 'dist/markdown.exe');
const pages = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'test-pages');
const names = readdirSync(pages);
const safe = new MarkdownIt({ html: false }), raw = new MarkdownIt({ html: true });
for (const m of [safe, raw]) m.validateLink = () => true;

const run = (name) => new Promise((done) => execFile(bin,
  [join(pages, name, 'source.html'), '--format', 'json', '--url', 'https://example.com/'],
  { maxBuffer: 1 << 28, timeout: 30000 }, (err, out) => {
    try { done(JSON.parse(out)); } catch { done({ error: String(err) }); }
  }));

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] !== '#' ? ENT[e] ?? m
  : String.fromCodePoint(Math.min(0x10ffff, e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1))));
const url = (u) => { u = u.trim().replace(/[\t\r\n]/g, ''); try { return decodeURI(new URL(u, 'https://example.com/').href); } catch { return u; } };
const BLOCK = /^(p|div|h\d|li|ul|ol|table|tr|td|th|br|pre|blockquote|section|article|figure|figcaption|hr|dd|dt|dl|header|footer|aside|nav|caption|img)$/;
const squash = (s) => s.replace(/\s+/g, ' ').trim();

function facts(html) {
  const f = { text: '', h: [], a: [], img: [], li: 0, pre: [], cell: 0, quote: 0, strong: '', em: '' };
  const depth = { strong: 0, em: 0 };
  let pre = null, skip = null;
  for (const [t] of html.matchAll(/<!--[\s\S]*?-->|<\/?[a-zA-Z](?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+|</g)) {
    if (t.startsWith('<!--')) continue;
    const m = t.length > 1 && t.match(/^<(\/?)([a-zA-Z0-9]+)/);
    if (!m) {
      if (skip) continue;
      const s = decode(t);
      f.text += s; if (pre !== null) pre += s;
      for (const k in depth) if (depth[k]) f[k] += s;
      continue;
    }
    const end = m[1] === '/', tag = m[2].toLowerCase();
    if (skip) { if (end && tag === skip) skip = null; continue; }
    if (/^(script|style|template|noscript|svg)$/.test(tag)) { if (!end && !t.endsWith('/>')) skip = tag; continue; }
    if (BLOCK.test(tag)) f.text += ' ';
    const attr = (n) => { const v = t.match(new RegExp(`\\s${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return v ? decode(v[1] ?? v[2] ?? v[3]) : ''; };
    const k = tag === 'b' || tag === 'strong' ? 'strong' : tag === 'i' || tag === 'em' ? 'em' : null;
    if (k) { depth[k] = Math.max(0, depth[k] + (end ? -1 : 1)); continue; }
    if (tag === 'pre') {
      if (!end) pre = ''; else if (pre !== null) { const s = pre.replace(/\r/g, '').replace(/\n+$/, ''); if (s) f.pre.push(s); pre = null; }
      continue;
    }
    if (tag === 'br' && pre !== null) pre += '\n';
    if (end) continue;
    if (/^h[1-6]$/.test(tag)) f.h.push(tag);
    else if (tag === 'a' && pre === null && attr('href') && !/^\s*(javascript|data|vbscript):/i.test(attr('href'))) { const u = url(attr('href')); if (f.a.at(-1) !== u) f.a.push(u); }
    else if (tag === 'img' && attr('src')) f.img.push(url(attr('src')));
    else if (/^(video|iframe|embed|audio)$/.test(tag) && attr('src')) f.a.push(url(attr('src')));
    else if (tag === 'li') f.li++;
    else if (tag === 'td' || tag === 'th') f.cell++;
    else if (tag === 'blockquote') f.quote++;
  }
  f.words = f.text.match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? [];
  return f;
}

function f1(a, b) {
  if (!a.length && !b.length) return 1;
  const c = new Map(); let hit = 0;
  for (const x of a) c.set(x, (c.get(x) ?? 0) + 1);
  for (const x of b) if (c.get(x) > 0) { c.set(x, c.get(x) - 1); hit++; }
  return 2 * hit / (a.length + b.length);
}
const chars = (s) => squash(s).replace(/ /g, '').split('');
const count = (a, b) => a === b ? 1 : Math.min(a, b) / Math.max(a, b);
const score = (a, b) => ({
  text: f1(a.words, b.words), h: f1(a.h, b.h), hOrder: +(a.h.join() === b.h.join()),
  a: f1(a.a, b.a), aOrder: +(a.a.join(' ') === b.a.join(' ')), img: f1(a.img, b.img), imgOrder: +(a.img.join(' ') === b.img.join(' ')),
  li: count(a.li, b.li), pre: f1(a.pre, b.pre), cell: count(a.cell, b.cell), quote: count(a.quote, b.quote),
  strong: f1(chars(a.strong), chars(b.strong)), em: f1(chars(a.em), chars(b.em)),
});

const show = arg('--show');
if (show) {
  const r = await run(show), x = facts(r.content), y = facts(safe.render(r.markdown));
  for (const k of ['a', 'words', 'pre']) {
    let i = 0; while (i < x[k].length && x[k][i] === y[k][i]) i++;
    if (i < Math.max(x[k].length, y[k].length)) console.log(k, x[k].length, y[k].length, JSON.stringify(x[k].slice(i, i + 3)).slice(0, 200), 'GOT', JSON.stringify(y[k].slice(i, i + 3)).slice(0, 200));
  }
  process.exit(0);
}
const results = [];
let next = 0, leaks = 0;
await Promise.all(Array.from({ length: Math.min(8, availableParallelism()) }, async () => {
  while (next < names.length) {
    const name = names[next++], r = await run(name);
    if (r.error || typeof r.markdown !== 'string') { results.push({ name, fail: r.error ?? 'no markdown', s: { text: 0 } }); continue; }
    const md = r.markdown, out = safe.render(md);
    // With html on, any difference from html off means raw HTML (or a comment) survived.
    const leak = raw.render(md) !== out;
    leaks += leak;
    results.push({ name, leak, s: score(facts(r.content ?? ''), facts(out)) });
  }
}));
const keys = Object.keys(results.find((r) => !r.fail)?.s ?? { text: 0 });
const mean = Object.fromEntries(keys.map((k) => [k, results.reduce((n, r) => n + (r.s[k] ?? 0), 0) / results.length]));
console.log(`pages ${results.length} failed ${results.filter((r) => r.fail).length} rawHtmlPages ${leaks}`);
console.log('mean ' + keys.map((k) => `${k}=${mean[k].toFixed(4)}`).join(' '));
for (const k of keys) {
  const bad = results.filter((r) => !((r.s[k] ?? 0) > 0.9999)).sort((x, y) => (x.s[k] ?? 0) - (y.s[k] ?? 0));
  if (bad.length) console.log(`${k} (${bad.length}): ` + bad.slice(0, 3).map((r) => `${r.name}=${(r.s[k] ?? 0).toFixed(3)}`).join(' '));
}
if (leaks) console.log('raw html: ' + results.filter((r) => r.leak).slice(0, 5).map((r) => r.name).join(' '));
const min = arg('--min-text-f1');
if (min !== undefined && (mean.text < +min || leaks || results.some((r) => r.fail))) process.exit(1);
