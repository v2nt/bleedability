// node tests/markdown/roundtrip.mjs --bin EXE [--min-text-f1 N] [--show NAME]
// Renders the Markdown output with markdown-it and checks, page by page, that nothing a reader
// of the source DOM would see is lost. Expectations come from the DOM of the Readability oracle
// snapshots and of our own HTML. Needs `npm ci` in tests/oracle too (jsdom).
import { execFile } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { createRequire } from 'node:module';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';

const here = dirname(fileURLToPath(import.meta.url));
const { JSDOM } = createRequire(join(here, '..', 'oracle', 'package.json'))('jsdom');
const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1]; };
const bin = resolve(arg('--bin') ?? 'dist/markdown.exe');
const pages = join(here, '..', 'fixtures', 'test-pages');
const snapshots = join(here, '..', 'oracle', 'snapshots');
// The URL the oracle resolved each page against.
const baseOf = (name) => {
  const f = join(pages, name, 'url.txt');
  return existsSync(f) ? readFileSync(f, 'utf8').trim() : 'https://example.com/';
};

// Every page must reach these. `text` is the share of source words still present.
const FLOORS = { text: 0.99, img: 1, alt: 1, link: 1, code: 1, cell: 1, row: 1 };
// page -> { metric: lower floor }. Every entry needs a comment saying why the loss is expected.
const EXCEPTIONS = {
};

// `any` shows everything we emit; `def` keeps markdown-it's production link validation.
const any = new MarkdownIt({ html: false }), raw = new MarkdownIt({ html: true });
for (const m of [any, raw]) m.validateLink = () => true;
const def = new MarkdownIt({ html: false });

const run = (name) => new Promise((done) => execFile(bin,
  [join(pages, name, 'source.html'), '--format', 'json', '--url', baseOf(name)],
  { maxBuffer: 1 << 28, timeout: 30000 }, (err, out) => {
    try { done(JSON.parse(out)); } catch { done({ error: String(err) }); }
  }));

const window = new JSDOM('').window;
const parse = (html) => { const d = window.document.implementation.createHTMLDocument(); d.body.innerHTML = html; return d.body; };
const HIDDEN = 'script,style,template,noscript,head,rp';
const BLOCK = /^(address|article|aside|blockquote|br|caption|center|dd|details|div|dl|dt|fieldset|figcaption|figure|footer|form|h\d|header|hr|img|li|main|nav|ol|p|pre|section|summary|svg|table|tbody|td|text|tfoot|th|thead|title|tr|ul)$/;
const all = (root, sel) => [...root.querySelectorAll(sel)].filter((e) => !e.closest(HIDDEN));
function textOf(node) {
  if (node.nodeType === 3) return node.data;
  if (node.nodeType !== 1 || node.matches(HIDDEN)) return '';
  const tag = node.localName;
  if (tag === 'svg') return [...node.querySelectorAll('text,title')].map((e) => ` ${e.textContent} `).join('');
  const inner = [...node.childNodes].map(textOf).join('');
  return BLOCK.test(tag) ? ` ${inner} ` : inner;
}
const words = (s) => s.match(/[\p{L}\p{N}]+/gu) ?? [];
// Whitespace and the annotation marks the serializer adds do not count.
const bare = (s) => s.replace(/[\s^_()]+/g, '');
const absolute = (u, base) => {
  u = (u ?? '').trim().replace(/[\t\r\n]/g, '');
  if (!u) return '';
  try { u = new URL(u, base).href; } catch { return u; }
  try { return decodeURI(u); } catch { return u; }
};
// The extractor's URL sanitiser removes these before any serializer sees them.
const SANITISED = /^(about|file):/i;
// Alt text is compared by letters and digits: markdown-it drops backslash-escaped characters from alt.
const letters = (s) => words(s).join('');
const RASTER = /^data:image\/(png|gif|jpe?g|webp)/i;
const usable = (u) => u && !SANITISED.test(u) && !/^(javascript|vbscript):/i.test(u) && (!/^data:/i.test(u) || RASTER.test(u));
// URL part of each srcset candidate; a comma ends a URL only at its end.
const srcset = (s) => [...(s ?? '').matchAll(/[\s,]*(\S*[^\s,])(?:(,)|\s*(?:\([^)]*\)|[^,(])*)?/g)].map((m) => m[1]);

/** What the Markdown of this HTML must still contain. */
function expect(html, base) {
  const body = parse(html);
  const images = [], links = new Set(), code = [], cells = [], rows = [];
  for (const e of all(body, 'img, picture:not(:has(img))')) {
    if (e.closest('pre,code,svg')) continue; // Code keeps its text only.
    const sources = e.closest('picture') ? [...e.closest('picture').querySelectorAll('source')] : [];
    const urls = [e.getAttribute('src'), ...[e, ...sources].flatMap((x) => srcset(x.getAttribute('srcset')))].map((u) => absolute(u, base)).filter(usable);
    // An image with only sanitised URLs loses them in extraction, not here.
    images.push({ urls, alt: letters(e.getAttribute('alt') ?? '') });
  }
  for (const a of all(body, 'a[href]')) {
    const href = a.getAttribute('href').trim();
    // A fragment names no target in Markdown; an empty anchor shows nothing to click.
    if (href.startsWith('#') || a.closest('svg') || (!a.textContent.trim() && !a.querySelector('img'))) continue;
    const u = absolute(href, base);
    if (u && !/^(javascript|vbscript|data):/i.test(u) && !SANITISED.test(u)) links.add(u);
  }
  for (const p of all(body, 'pre')) {
    if (p.closest('h1,h2,h3,h4,h5,h6')) continue; // A heading is one line.
    const c = p.cloneNode(true);
    for (const br of c.querySelectorAll('br')) br.replaceWith('\n');
    for (const x of c.querySelectorAll('script,style')) x.remove();
    const s = c.textContent.replace(/\r\n?/g, '\n').replace(/\n+$/, '');
    if (s) code.push(s);
  }
  for (const c of all(body, 'td,th')) {
    if (c.querySelector('table,pre,a code, code a')) continue; // Checked through their own contents.
    const s = bare(textOf(c));
    if (s) cells.push(s);
  }
  for (const t of all(body, 'table')) {
    // Layout tables may flatten.
    if (/^(presentation|none)$/.test(t.getAttribute('role')) || t.querySelector('table,h1,h2,h3,h4,h5,h6,hr') || t.closest('h1,h2,h3,h4,h5,h6')) continue;
    const trs = [...t.querySelectorAll('tr')];
    if (trs.length < 2) continue;
    for (const tr of trs) {
      const r = [...tr.children].filter((c) => !c.querySelector('pre,code a, a code')).map((c) => bare(textOf(c))).filter(Boolean);
      if (r.length > 1) rows.push(r);
    }
  }
  return { words: words(textOf(body)), images, links: [...links], code, cells, rows };
}

/** What a renderer made of the Markdown. */
function rendered(html, base) {
  const body = parse(html);
  const text = bare(textOf(body));
  return {
    words: words(`${textOf(body)} ${all(body, 'img').map((e) => e.alt).join(' ')}`),
    img: all(body, 'img').map((e) => ({ url: absolute(e.getAttribute('src'), base), alt: letters(e.alt) })),
    href: all(body, 'a[href]').map((e) => e.getAttribute('href')),
    code: all(body, 'pre').map((e) => e.textContent.replace(/\n+$/, '')),
    // A row is a table row, or a list item holding one nested item per cell.
    rows: all(body, 'tr, li').map((e) => bare(textOf(e))),
    text,
  };
}

const bag = (list) => list.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());
const take = (m, x) => m.get(x) > 0 && (m.set(x, m.get(x) - 1), true);

/** Per metric: how many expectations there are and which were missed. */
function compare(want, got, base) {
  const miss = {}, total = {};
  const check = (k, list, ok) => { total[k] = list.length; miss[k] = list.filter((x) => !ok(x)); };
  const w = bag(got.words);
  check('text', want.words, (x) => take(w, x));
  const free = [...got.img];
  check('img', want.images.filter((i) => i.urls.length), (i) => {
    const at = free.findIndex((g) => i.urls.includes(g.url));
    return at >= 0 && !!free.splice(at, 1);
  });
  check('alt', want.images.filter((i) => i.alt), (i) => got.img.some((g) => g.alt === i.alt) || letters(got.words.join(' ')).includes(i.alt));
  const hrefs = new Set(got.href.map((u) => absolute(u, base)));
  check('link', want.links, (u) => hrefs.has(u));
  const c = bag(got.code);
  check('code', want.code, (s) => take(c, s));
  check('cell', want.cells, (s) => got.text.includes(s));
  check('row', want.rows, (r) => got.rows.some((line) => r.every((s) => line.includes(s))));
  return { miss, total };
}

const unsafe = (r) => r.href.some((u) => u.startsWith('#') || /^\s*(javascript|vbscript|data):/i.test(u))
  || r.img.some((i) => /^(javascript|vbscript):/i.test(i.url) || (/^data:/i.test(i.url) && !RASTER.test(i.url)));

async function check(name) {
  const r = await run(name);
  if (r.error || typeof r.markdown !== 'string') return { name, errors: [r.error ?? 'no markdown'], score: {} };
  const md = r.markdown, out = any.render(md), errors = [];
  // With html on, any difference from html off means raw HTML (or a comment) survived.
  if (raw.render(md) !== out) errors.push('raw HTML survived');
  const base = baseOf(name), loose = rendered(out, base), strict = rendered(def.render(md), base);
  if (unsafe(loose)) errors.push('dead fragment or script/data URL');
  const oracle = JSON.parse(readFileSync(join(snapshots, `${name}.json`), 'utf8')).content ?? '';
  const score = {}, details = {};
  for (const [source, html] of [['oracle', oracle], ['own', r.content ?? '']]) {
    const want = expect(html, base);
    for (const [pass, got] of [['any', loose], ['default', strict]]) {
      const { miss, total } = compare(want, got, base);
      for (const k in FLOORS) {
        const s = total[k] ? 1 - miss[k].length / total[k] : 1;
        if (s < (score[k] ?? 2)) { score[k] = s; details[k] = { source, pass, missed: miss[k].length, of: total[k], first: miss[k].slice(0, 3) }; }
      }
    }
  }
  return { name, errors, score, details };
}

const show = arg('--show');
if (show) {
  const r = await check(show);
  console.log(JSON.stringify({ errors: r.errors, below: Object.fromEntries(Object.entries(r.details ?? {}).filter(([k]) => r.score[k] < 1)) }, null, 1).slice(0, 4000));
  process.exit(0);
}
const names = readdirSync(pages), results = [];
let next = 0;
await Promise.all(Array.from({ length: Math.min(8, availableParallelism()) }, async () => {
  while (next < names.length) results.push(await check(names[next++]));
}));
const minText = +(arg('--min-text-f1') ?? 0);
const failures = [];
for (const r of results.sort((a, b) => a.name.localeCompare(b.name))) {
  for (const e of r.errors) failures.push(`${r.name}: ${e}`);
  for (const [k, floor] of Object.entries(FLOORS)) {
    const limit = EXCEPTIONS[r.name]?.[k] ?? floor;
    if (r.score[k] < limit) failures.push(`${r.name}: ${k} ${r.score[k].toFixed(4)} < ${limit} (${r.details[k].missed}/${r.details[k].of}, ${r.details[k].source}, ${r.details[k].pass} validation)`);
  }
}
const mean = Object.fromEntries(Object.keys(FLOORS).map((k) => [k, results.reduce((n, r) => n + (r.score[k] ?? 0), 0) / results.length]));
console.log(`pages ${results.length} failures ${failures.length}`);
console.log('mean ' + Object.entries(mean).map(([k, v]) => `${k}=${v.toFixed(4)}`).join(' '));
for (const f of failures.slice(0, 40)) console.log(f);
if (failures.length || mean.text < minText) process.exit(1);
