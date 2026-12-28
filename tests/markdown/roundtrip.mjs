// node tests/markdown/roundtrip.mjs --bin EXE [--min-text-f1 N] [--show NAME]
// Renders the Markdown output with markdown-it and checks, page by page, that nothing a reader
// of the source DOM would see is lost. Expectations come from the DOM of the Readability oracle
// snapshots and of our own HTML. Needs `npm ci` in tests/oracle too (jsdom).
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';
import footnote from 'markdown-it-footnote';
import texmath from 'markdown-it-texmath';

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

// `any` shows everything we emit; `def` keeps markdown-it's production link validation. The default
// mode writes footnotes and `$` formulas, so its renderers read them; `--compat` writes neither.
const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const engine = { renderToString: (tex, o) => `<span class="tex" data-display="${!!o?.displayMode}">${escape(tex)}</span>` };
const renderers = (extended) => {
  const make = (html) => {
    const m = new MarkdownIt({ html });
    if (!extended) return m;
    m.use(footnote).use(texmath, { engine, delimiters: 'dollars' });
    // The label we wrote, not the plugin's own count.
    m.renderer.rules.footnote_caption = (tokens, i) => `[${tokens[i].meta.label}]`;
    return m;
  };
  const any = make(false), raw = make(true);
  for (const m of [any, raw]) m.validateLink = () => true;
  return { any, raw, def: make(false) };
};
const PLAIN = renderers(false), EXTENDED = renderers(true);

const run = (name, flags) => new Promise((done) => execFile(bin,
  [join(pages, name, 'source.html'), '--format', 'json', '--url', baseOf(name), ...flags],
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

/** Replaces what Markdown writes in its own way: formulas by their TeX, and the way back from a note. */
function translate(body) {
  for (const m of body.querySelectorAll('math[alttext]')) m.replaceWith(` ${m.getAttribute('alttext')} `);
  const target = (a) => { try { return body.ownerDocument.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))); } catch { return null; } };
  // A saved page may link its notes through its own address.
  for (const a of body.querySelectorAll('.reference a[href*="#"], .mw-cite-backlink a[href*="#"], [id^="cite_ref"] a[href*="#"], [id^="cite_note"] a[href*="#cite_ref"]')) {
    const at = a.getAttribute('href').slice(a.getAttribute('href').indexOf('#'));
    if (target({ getAttribute: () => at })) a.setAttribute('href', at);
  }
  const inPage = [...body.querySelectorAll('a[href^="#"]')];
  // Two links that lead to each other, the later one in the note.
  const notes = new Map();
  for (const a of inPage) if (a.closest('sup') || /note|reference/i.test(a.className)) notes.set(a, target(a));
  const back = inPage.filter((b) => {
    const to = target(b);
    return to && [...notes].some(([a, note]) => a !== b && note && (to.contains(a) || a.contains(to)) && (note.contains(b) || note.parentElement?.contains(b)));
  });
  for (const b of back) b.remove();
  return body;
}

/** What the Markdown of this HTML must still contain. */
function expect(html, base, compat) {
  const body = compat ? parse(html) : translate(parse(html));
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
  // The renderer's own links between references and notes.
  for (const e of body.querySelectorAll('.footnote-backref')) e.remove();
  for (const e of body.querySelectorAll('.footnote-ref a')) e.removeAttribute('href');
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

// The oracle snapshots are Readability's output, so they bind `--compat`; the default mode drops
// more on purpose and is held to its own HTML.
async function check(name, compat) {
  const r = await run(name, compat ? ['--compat'] : []);
  if (r.error || typeof r.markdown !== 'string') return { name, errors: [r.error ?? 'no markdown'], score: {} };
  const { any, raw, def } = compat ? PLAIN : EXTENDED;
  const md = r.markdown, out = any.render(md), errors = [];
  // With html on, any difference from html off means raw HTML (or a comment) survived.
  if (raw.render(md) !== out) errors.push('raw HTML survived');
  const base = baseOf(name), loose = rendered(out, base), strict = rendered(def.render(md), base);
  if (unsafe(loose)) errors.push('dead fragment or script/data URL');
  const oracle = JSON.parse(readFileSync(join(snapshots, `${name}.json`), 'utf8')).content ?? '';
  const score = {}, details = {};
  for (const [source, html] of [...(compat ? [['oracle', oracle]] : []), ['own', r.content ?? '']]) {
    const want = expect(html, base, compat);
    for (const [pass, got] of [['any', loose], ['default', strict]]) {
      const { miss, total } = compare(want, got, base);
      for (const k in FLOORS) {
        const s = total[k] ? 1 - miss[k].length / total[k] : 1;
        if (s < (score[k] ?? 2)) { score[k] = s; details[k] = { source, pass, missed: miss[k].length, of: total[k], first: miss[k].slice(0, 3) }; }
      }
    }
  }
  return { name: compat ? `${name} (compat)` : name, errors, score, details };
}

// Structure the word and URL metrics cannot see, asserted on the rendered DOM of small pages:
// which list item owns a text, how many ordered items there are and their numbers, and the exact
// characters of inline code.
const filler = '<p>This ordinary paragraph gives the extractor, which wants prose, enough text to keep the article. '.repeat(8) + '</p>';
const ownText = (li) => { const c = li.cloneNode(true); for (const l of c.querySelectorAll('ul,ol')) l.remove(); return c.textContent.replace(/\s+/g, ' ').trim(); };
// A number the list shows, either counted by the list or written out as text.
const numbered = (li) => {
  const literal = /^(\d+)\.\s*(.*)$/.exec(ownText(li));
  if (literal) return `${literal[1]} ${literal[2]}`;
  const list = li.parentElement;
  return list.localName === 'ol' ? `${+(list.getAttribute('start') ?? 1) + [...list.children].indexOf(li)} ${ownText(li)}` : ownText(li);
};
const items = (body) => [...body.querySelectorAll('li')];
const ordered = (start, numbers) => [
  `<ol start="${start}"><li>alpha</li><li>beta</li><li>gamma</li></ol>`,
  (b) => items(b).map(numbered), numbers.map((n, i) => `${n} ${['alpha', 'beta', 'gamma'][i]}`),
];
const pres = (b) => [...b.querySelectorAll('pre code')].map((c) => [c.className, c.textContent]);
const tex = (b) => [...b.querySelectorAll('.tex')].map((e) => [e.dataset.display, e.textContent]);
// Each reference with the text of the note it leads to.
const cited = (b) => [...b.querySelectorAll('.footnote-ref a')].map((a) => {
  const note = [...b.querySelectorAll('.footnote-item')].find((li) => `#${li.id}` === a.getAttribute('href'));
  for (const e of note?.querySelectorAll('.footnote-backref') ?? []) e.remove();
  return note ? [...note.children].map((e) => e.textContent.trim()) : null;
});
const katex = (t, shown) => `<span class="katex"><span class="katex-mathml"><math><semantics><mrow><mi>x</mi></mrow><annotation encoding="application/x-tex">${t}</annotation></semantics></math></span><span class="katex-html" aria-hidden="true">${shown}</span></span>`;
const STRUCTURE = {
  'code gutter table': ['<table class="highlighttable"><tr><td class="linenos"><pre>1\n2</pre></td><td class="code"><pre><code class="language-py">if a:\n    b = 2\n</code></pre></td></tr></table>', pres, [['language-py', 'if a:\n    b = 2\n']]],
  'code gutter spans': ['<pre class="language-js"><code><span class="line-number">1</span>let a\n<span class="line-number">2</span>\n<span class="line-number">3</span>let b</code></pre>', pres, [['language-js', 'let a\n\nlet b\n']]],
  'code own numbers': ['<pre><code>1 one\n2 two\n3 three</code></pre>', pres, [['', '1 one\n2 two\n3 three\n']]],
  'code numeric column': ['<table><tr><th>n</th><th>name</th></tr><tr><td>1</td><td>one</td></tr><tr><td>2</td><td>two</td></tr></table>', (b) => [...b.querySelectorAll('td')].map((c) => c.textContent), ['1', 'one', '2', 'two']],
  'math katex': [`<p>So ${katex('x_1^2 &lt; \\frac{a}{b}', 'x')} holds.</p>`, tex, [['false', 'x_1^2 < \\frac{a}{b}']]],
  'math display script': ['<p>So</p><script type="math/tex; mode=display">\\begin{aligned}a&=b\\\\c&=d\\end{aligned}</script><p>holds.</p>', tex, [['true', '\\begin{aligned}a&=b\\\\c&=d\\end{aligned}']]],
  'math stays inert': ['<p>So <span data-math="\\text{&lt;b&gt;}[a](x)">x</span>.</p>', (b) => [tex(b).length, b.querySelectorAll('a, b').length], [1, 0]],
  'math and money': [`<p>Pay $5 or $x$ for ${katex('y', 'y')} and $6.</p>`, (b) => [tex(b), b.textContent.includes('Pay $5 or $x$ for y and $6.')], [[['false', 'y']], true]],
  'money only': ['<p>Set $HOME and $PATH, or pay 5$ and 6$ of $7.</p>', (b) => [tex(b), b.textContent.includes('Set $HOME and $PATH, or pay 5$ and 6$ of $7.')], [[], true]],
  'notes repeated': ['<p>A<sup><a href="#fn1" id="r1" class="footnote-ref">1</a></sup> B<sup><a href="#fn2" id="r2" class="footnote-ref">2</a></sup> C<sup><a href="#fn1" id="r3" class="footnote-ref">1</a></sup></p><section class="footnotes"><ol><li id="fn1"><p>One.</p><p>More.</p><pre><code>x = 1</code></pre><p><a href="#r1" class="footnote-backref">↩</a></p></li><li id="fn2"><p>Two. <a href="#r2">↩</a></p></li></ol></section>', cited, [['One.', 'More.', 'x = 1'], ['Two.'], ['One.', 'More.', 'x = 1']]],
  'code with links': ['<p>Takes <code><a href="https://o.org/m">Map</a>&lt;<a href="https://o.org/k">K</a>&gt;</code> here.</p>', (b) => [[...b.querySelectorAll('code')].map((c) => c.textContent), [...b.querySelectorAll('a')].map((a) => a.textContent)], [['Map', '<', 'K', '>'], ['Map', 'K']]],
  'list ownership': ['<ol><li>root<ul><li>child</li></ul>parent tail.</li></ol>', (b) => items(b).map(ownText), ['root parent tail.', 'child']],
  'ordered past marker limit': ordered('999999999', [999999999, 1000000000, 1000000001]),
  'ordered ten digits': ordered('1000000000', [1000000000, 1000000001, 1000000002]),
  'ordered signed start': ordered('+6', [6, 7, 8]),
  'ordered padded start': ordered(' 6 ', [6, 7, 8]),
  'inline code spaces': ['<p>Run <code>x  y</code> now.</p>', (b) => [...b.querySelectorAll('code')].map((c) => c.textContent), ['x  y']],
  'padded inline code': ['<p>A<code> x </code>.</p>', (b) => [...b.querySelectorAll('p')].filter((p) => p.querySelector('code')).map((p) => p.textContent), ['A x .']],
  'punctuation emphasis': ['<p>Mark A<em>.</em>B here.</p>', (b) => [...b.querySelectorAll('p')].map((p) => p.textContent).filter((t) => t.startsWith('Mark')), ['Mark A.B here.']],
};

async function structure() {
  const dir = mkdtempSync(join(tmpdir(), 'roundtrip-')), failed = [];
  for (const [name, [html, read, want]] of Object.entries(STRUCTURE)) {
    const file = join(dir, 'page.html');
    writeFileSync(file, `<html><body><article>${filler}${html}${filler}</article></body></html>`);
    const md = await new Promise((done) => execFile(bin, [file, '--format', 'json'], { timeout: 30000 }, (err, out) => {
      try { done(JSON.parse(out).markdown); } catch { done(''); }
    }));
    const got = JSON.stringify(read(parse(EXTENDED.any.render(md ?? ''))));
    if (got !== JSON.stringify(want)) failed.push(`structure ${name}: ${got} != ${JSON.stringify(want)}`);
  }
  rmSync(dir, { recursive: true, force: true });
  return failed;
}

const show = arg('--show');
if (show) {
  const r = await check(show, process.argv.includes('--compat'));
  console.log(JSON.stringify({ errors: r.errors, below: Object.fromEntries(Object.entries(r.details ?? {}).filter(([k]) => r.score[k] < 1)) }, null, 1).slice(0, 4000));
  process.exit(0);
}
const names = readdirSync(pages).flatMap((n) => [[n, false], [n, true]]), results = [];
let next = 0;
await Promise.all(Array.from({ length: Math.min(8, availableParallelism()) }, async () => {
  while (next < names.length) results.push(await check(...names[next++]));
}));
const minText = +(arg('--min-text-f1') ?? 0);
const failures = await structure();
for (const r of results.sort((a, b) => a.name.localeCompare(b.name))) {
  for (const e of r.errors) failures.push(`${r.name}: ${e}`);
  for (const [k, floor] of Object.entries(FLOORS)) {
    const limit = EXCEPTIONS[r.name.replace(' (compat)', '')]?.[k] ?? floor;
    if (r.score[k] < limit) failures.push(`${r.name}: ${k} ${r.score[k].toFixed(4)} < ${limit} (${r.details[k].missed}/${r.details[k].of}, ${r.details[k].source}, ${r.details[k].pass} validation)`);
  }
}
const mean = Object.fromEntries(Object.keys(FLOORS).map((k) => [k, results.reduce((n, r) => n + (r.score[k] ?? 0), 0) / results.length]));
console.log(`renders ${results.length} failures ${failures.length}`);
console.log('mean ' + Object.entries(mean).map(([k, v]) => `${k}=${v.toFixed(4)}`).join(' '));
for (const f of failures.slice(0, 40)) console.log(f);
if (failures.length || mean.text < minText) process.exit(1);
