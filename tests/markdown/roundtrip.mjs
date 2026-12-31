// node tests/markdown/roundtrip.mjs --bin EXE [--min-text-f1 N] [--show NAME] [--only generated] [--count N] [--seed N] [--source]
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
import { generator } from './generated.mjs';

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
const FLOORS = { text: 0.99, img: 1, alt: 1, link: 1, title: 1, code: 1, cell: 1, row: 1, grid: 1 };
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
    // `<address>` is an address the page has as plain text, so it is compared as text.
    m.core.ruler.push('bare-address', (state) => {
      for (const t of state.tokens) if (t.children) t.children = t.children.filter((c) => c.markup !== 'autolink');
    });
    // markdown-it leaves escaped characters out of `alt`; a reader's renderer should not.
    const plain = m.renderer.renderInlineAsText;
    m.renderer.renderInlineAsText = function (tokens, o, env) {
      return tokens.map((t) => (t.type === 'text_special' ? t.content : plain.call(this, [t], o, env))).join('');
    };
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
// Alt text of an image that became plain text is compared by letters and digits.
const letters = (s) => words(s).join('');
const RASTER = /^data:image\/(png|gif|jpe?g|webp)/i;
const usable = (u) => u && !SANITISED.test(u) && !/^(javascript|vbscript):/i.test(u) && (!/^data:/i.test(u) || RASTER.test(u));
// URL part of each srcset candidate; a comma ends a URL only at its end.
const srcset = (s) => [...(s ?? '').matchAll(/[\s,]*(\S*[^\s,])(?:(,)|\s*(?:\([^)]*\)|[^,(])*)?/g)].map((m) => m[1]);

const flat = (s) => (s ?? '').replace(/\s+/g, ' ').trim();
// The code of a listing: a renderer ends the last line, whether or not the source did.
const listing = (s) => { s = s.replace(/\r\n?/g, '\n'); return !s || s.endsWith('\n') ? s : `${s}\n`; };

/** The cells of a table by row and column, as browsers place them: a `rowspan` covers the rows below
 * it up to the end of its row group, `rowspan="0"` all of them. */
function gridOf(table) {
  const rows = [], number = (e, k) => { const v = parseInt(e.getAttribute(k), 10); return v >= 0 ? v : 1; };
  let group = null, open = [];
  for (const tr of table.querySelectorAll('tr')) {
    if (tr.parentElement !== group) { group = tr.parentElement; open = []; }
    const row = { group, own: [], at: [] };
    open.forEach((o, x) => { if (o.left > 0) { row.at[x] = o.cell; o.left--; } });
    let x = 0;
    for (const cell of tr.children) {
      if (!cell.matches('td,th')) continue;
      while (row.at[x]) x++;
      const width = Math.min(number(cell, 'colspan') || 1, 1000), down = number(cell, 'rowspan') || Infinity;
      row.own.push({ cell, x, width });
      for (let k = x; k < x + width; k++) {
        row.at[k] ??= cell;
        if (down - 1 > (open[k]?.left ?? 0)) open[k] = { cell, left: down - 1 };
      }
      x += width;
    }
    rows.push(row);
  }
  return rows;
}

/** The header rows: a leading `thead`, else leading rows of `th` up to a lone label at the left. */
function headOf(rows) {
  let k = 0;
  if (rows[0]?.group.localName === 'thead') {
    while (rows[k]?.group === rows[0].group) k++;
    if (k <= 5 && k < rows.length) return k;
  }
  for (k = 0; k < rows.length; k++) {
    const { own } = rows[k];
    if (!own.length || own.some((c) => c.cell.localName !== 'th') || (k && own.length === 1 && own[0].x === 0)) break;
  }
  return k > 5 || k === rows.length ? 1 : k;
}

const cellText = (c) => bare(textOf(c));
const inlined = (c) => !c.querySelector('pre,code a,a code'); // Links in code are listed beside it.

/** What a pipe table must show: per column its header cells, and each body cell in its column. */
function tableOf(t, readable = inlined) {
  const rows = gridOf(t).filter((r) => r.own.length), head = headOf(rows);
  if (!head) return null; // The first row stands in as the header; see `row` for its cells.
  const width = Math.max(...rows.flatMap((r) => r.own.map((c) => c.x))) + 1;
  if (width < 2 || width > 64) return null;
  // A cell over the whole table tells no column apart: it is shown once, in the first.
  const whole = new Set(rows.flatMap((r) => r.own).filter((c) => c.x === 0 && c.width >= width).map((c) => c.cell));
  const heads = Array.from({ length: width }, (_, x) => {
    const over = [...new Set(rows.slice(0, head).map((r) => r.at[x]).filter(Boolean))];
    return over.every(readable) ? over.filter((c) => x === 0 || !whole.has(c)).map(cellText).join('') : null;
  });
  const body = rows.slice(head).map((r) => Array.from({ length: width }, (_, x) => {
    const own = r.own.find((c) => c.x === x);
    return !own ? '' : readable(own.cell) ? cellText(own.cell) : null;
  }));
  return { heads, body };
}
const sameCells = (want, got) => got && want.length === got.length && want.every((s, i) => s === null || s === got[i]);
const sameTable = (want, got) => sameCells(want.heads, got.heads) && want.body.length === got.body.length && want.body.every((r, i) => sameCells(r, got.body[i]));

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
// Readability, and so --compat, writes a code block that starts with an empty line as it is, and a parser
// drops one newline after `<pre>`. One more keeps the text that was written.
const asWritten = (html) => html.replace(/<pre(?:\s[^<>]*)?>(?=\n)/g, '$&\n');

function expect(html, base, compat) {
  const body = compat ? parse(html) : translate(parse(html));
  const images = [], links = new Set(), titles = [], code = [], cells = [], rows = [], grids = [];
  for (const e of all(body, 'img, picture:not(:has(img))')) {
    if (e.closest('pre,code,svg')) continue; // Code keeps its text only.
    const sources = e.closest('picture') ? [...e.closest('picture').querySelectorAll('source')] : [];
    const urls = [e.getAttribute('src'), ...[e, ...sources].flatMap((x) => srcset(x.getAttribute('srcset')))].map((u) => absolute(u, base)).filter((u) => usable(u) && (compat || !LARGE_DATA.test(u)));
    // An image with only sanitised URLs loses them in extraction, not here.
    images.push({ urls, alt: flat(e.getAttribute('alt')) });
    if (urls.length && flat(e.getAttribute('title')) && e.localName === 'img') titles.push(flat(e.getAttribute('title')));
  }
  for (const a of all(body, 'a[href]')) {
    const href = a.getAttribute('href').trim();
    // A fragment names no target in Markdown; an empty anchor shows nothing to click.
    if (href.startsWith('#') || a.closest('svg') || (!a.textContent.trim() && !a.querySelector('img'))) continue;
    const u = absolute(href, base);
    if (u && !/^(javascript|vbscript|data):/i.test(u) && !SANITISED.test(u)) {
      links.add(u);
      if (flat(a.getAttribute('title')) && a.textContent.trim() && !a.closest('pre,code,h1,h2,h3,h4,h5,h6')) titles.push(flat(a.getAttribute('title')));
    }
  }
  for (const p of all(body, 'pre')) {
    if (p.closest('h1,h2,h3,h4,h5,h6')) continue; // A heading is one line.
    const c = p.cloneNode(true);
    for (const br of c.querySelectorAll('br')) br.replaceWith('\n');
    for (const x of c.querySelectorAll('script,style')) x.remove();
    if (/[^\r\n]/.test(c.textContent)) code.push(listing(c.textContent));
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
    // Tables with block content may become lists, which `row` checks.
    const grid = t.querySelector('p,div,ul,ol,pre,blockquote') || t.closest('table table') ? null : tableOf(t);
    if (grid) grids.push(grid);
    for (const tr of trs) {
      const r = [...tr.children].filter((c) => !c.querySelector('pre,code a, a code')).map((c) => bare(textOf(c))).filter(Boolean);
      if (r.length > 1) rows.push(r);
    }
  }
  return { words: words(textOf(body)), images, links: [...links], titles, code, cells, rows, grids };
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
    img: all(body, 'img').map((e) => ({ url: absolute(e.getAttribute('src'), base), alt: flat(e.alt) })),
    titles: all(body, '[title]').map((e) => flat(e.title)),
    href: all(body, 'a[href]').map((e) => e.getAttribute('href')),
    code: all(body, 'pre').map((e) => e.textContent),
    // A row is a table row, or a list item holding one nested item per cell.
    rows: all(body, 'tr, li').map((e) => bare(textOf(e))),
    grids: all(body, 'table').map((t) => {
      const line = (tr) => [...tr.children].map(cellText);
      return { heads: line(t.tHead.rows[0]), body: [...t.querySelectorAll('tbody tr')].map(line) };
    }),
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
  check('alt', want.images.filter((i) => i.alt), (i) => got.img.some((g) => g.alt === i.alt) || (!i.urls.length && letters(got.words.join(' ')).includes(letters(i.alt))));
  const hrefs = new Set(got.href.map((u) => absolute(u, base)));
  check('link', want.links, (u) => hrefs.has(u));
  const t = new Set(got.titles);
  check('title', want.titles, (s) => t.has(s));
  const c = bag(got.code);
  check('code', want.code, (s) => take(c, s));
  check('cell', want.cells, (s) => got.text.includes(s));
  check('row', want.rows, (r) => got.rows.some((line) => r.every((s) => line.includes(s))));
  const tables = [...got.grids];
  check('grid', want.grids, (g) => {
    const at = tables.findIndex((o) => sameTable(g, o));
    return at >= 0 && !!tables.splice(at, 1);
  });
  return { miss, total };
}

const unsafe = (r) => r.href.some((u) => u.startsWith('#') || /^\s*(javascript|vbscript|data):/i.test(u))
  || r.img.some((i) => /^(javascript|vbscript):/i.test(i.url) || (/^data:/i.test(i.url) && !RASTER.test(i.url)));

// The oracle snapshots are Readability's output, so they bind `--compat`; the default mode drops
// more on purpose and is held to its own HTML.
// Outside --compat an inlined picture over 1024 bytes leaves only its alt text.
const LARGE_DATA = /data:image\/[^\s)>]{1014,}/i;
async function check(name, compat) {
  const r = await run(name, compat ? ['--compat'] : []);
  if (r.error || typeof r.markdown !== 'string') return { name, errors: [r.error ?? 'no markdown'], score: {} };
  const { any, raw, def } = compat ? PLAIN : EXTENDED;
  const md = r.markdown, out = any.render(md), errors = [];
  // With html on, any difference from html off means raw HTML (or a comment) survived.
  if (raw.render(md) !== out) errors.push('raw HTML survived');
  if (!compat && LARGE_DATA.test(md)) errors.push('large inlined picture survived');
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
const lines = (b) => [...b.querySelectorAll('tr')].map((r) => `${r.parentElement.localName} ${[...r.children].map((c) => c.textContent.trim()).join('|')}`);
const lists = (b) => all(b, 'ol,ul').map((l) => `${l.localName}${l.start ?? ''}:${[...l.children].map((c) => flat(c.textContent)).join('|')}`);
const heads = (b) => all(b, 'h2,h3').map((h) => h.textContent + (h.querySelector('a')?.href ?? ''));
const STRUCTURE = {
  'link around a listing': ['<a href="https://e.org/x"><pre>one\ntwo</pre></a><p>k <a href="https://e.org/y">y</a></p>', (b) => [...b.querySelectorAll('pre, a')].map((e) => e.getAttribute('href') ?? e.textContent.trim()), ['one\ntwo', 'https://e.org/x', 'https://e.org/y']],
  'numbers that jump': ['<ol><li>One</li><li value="10">Ten</li><li>Eleven</li><li value="4">Four</li></ol>', lists, ['ol1:One', 'ol10:Ten|Eleven', 'ol4:Four']],
  'nested numbers that jump': ['<ul><li>x<ol><li>a</li><li value="5">b</li><li>c</li></ol></li><li>y</li></ul>', (b) => lists(b).slice(1), ['ol1:a', 'ol5:b|c']],
  'task list': ['<ul><li><input type="checkbox" checked>Done</li><li><label><input type="checkbox"> To do</label></li></ul>', lists, ['ul:[x] Done|[ ] To do']],
  'one empty bullet': ['<ul><li><ul><li>a</li><li>b</li></ul></li></ul>', lists, ['ul:a|b']],
  'row list named by its first cell': ['<table><tr><th>Kind</th><td><ul><li>a</li><li>b</li></ul></td></tr><tr><th>Year</th><td>1998</td></tr></table>', (b) => all(b, 'ul > li > ul').map((l) => [...l.children].map((c) => flat(c.textContent)).join('|')), ['a|b', '1998']],
  'headings': ['<h2><a href="#a">Self</a></h2><p>k</p><h2>Learn C #</h2><p>k</p><h3><a href="https://e.org/x">Else</a></h3>', heads, ['Self', 'Learn C #', 'Elsehttps://e.org/x']],
  'table rowspan zero': ['<table><thead><tr><th>Station</th><th>Month</th><th>Depth</th></tr></thead><tbody><tr><td rowspan="0">London</td><td>May</td><td>2.0</td></tr><tr><td>June</td><td>1.5</td></tr></tbody><tfoot><tr><td>All</td><td>2</td><td>3.5</td></tr></tfoot></table>', lines, ['thead Station|Month|Depth', 'tbody London|May|2.0', 'tbody |June|1.5', 'tbody All|2|3.5']],
  'table rowspan ends with its group': ['<table><thead><tr><th>a</th><th>b</th></tr></thead><tbody><tr><td rowspan="9">c</td><td>d</td></tr></tbody><tbody><tr><td>e</td><td>f</td></tr></tbody></table>', lines, ['thead a|b', 'tbody c|d', 'tbody e|f']],
  'table long rowspan': [`<table><tr><th>a</th><th>b</th></tr><tr><td rowspan="80">c</td><td>0</td></tr>${Array.from({ length: 79 }, (_, i) => `<tr><td>${i + 1}</td></tr>`).join('')}</table>`, (b) => lines(b).slice(-2), ['tbody |78', 'tbody |79']],
  'table two header rows': ['<table><thead><tr><th rowspan="2" colspan="2">Site</th><th>Depth</th></tr><tr><th>m</th></tr></thead><tbody><tr><td>A</td><td>B</td><td>2.0</td></tr></tbody></table>', lines, ['thead Site|Site|Depth m', 'tbody A|B|2.0']],
  'table grouped header': ['<table><tr><th rowspan="2">Site</th><th colspan="2">2020</th></tr><tr><th>May</th><th><a href="https://e.org/j">June</a></th></tr><tr><td>A</td><td>1</td><td>2</td></tr></table>', lines, ['thead Site|2020 May|2020 June', 'tbody A|1|2']],
  'table title row': ['<table><thead><tr><th colspan="2">Rivers</th></tr><tr><th>Name</th><th>Depth</th></tr></thead><tbody><tr><td>A</td><td>1</td></tr></tbody></table>', lines, ['thead Rivers Name|Depth', 'tbody A|1']],
  'table row list headers': ['<table><thead><tr><th rowspan="2">Site</th><th colspan="2">2020</th></tr><tr><th>May</th><th>June</th></tr></thead><tbody><tr><td rowspan="0">A</td><td>1</td><td><ul><li>x</li><li>y</li></ul></td></tr><tr><td>3</td><td>4</td></tr></tbody></table>', (b) => items(b).map(ownText).filter((t) => /:/.test(t)), ['Site: A', '2020 May: 1', '2020 June:', '2020 May: 3', '2020 June: 4']],
  'titles keep entities': ['<p>See <a href="https://e.org/a" title="A &amp;copy; &amp;#65; B">a</a> <img src="https://e.org/i.png" alt="&amp;copy; &amp;amp;" title="C &amp;lt; D"> <code><a href="https://e.org/c" title="&amp;reg; E">c</a></code></p>', (b) => [...b.querySelectorAll('[title]')].map((e) => [e.title, e.getAttribute('alt')]), [['A &copy; &#65; B', null], ['C &lt; D', '&copy; &amp;'], ['&reg; E', null]]],
  'code blank last lines': ['<pre><code>first\n\nsecond\n\n</code></pre><ul><li><pre>x\n\n\n</pre></li></ul><blockquote><pre>y\n\n</pre></blockquote>', pres, [['', 'first\n\nsecond\n\n'], ['', 'x\n\n\n'], ['', 'y\n\n']]],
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

/** Every table, listing, link, image and code span in order, with the lists and quotes around it. */
// Outside --compat a list of one item that holds only another list is written as that list.
function withoutEmptyBullets(body) {
  const only = (e) => (e.children.length === 1 && [...e.childNodes].every((c) => c.nodeType !== 3 || !c.data.trim()) ? e.firstElementChild : null);
  for (const l of [...body.querySelectorAll('ul,ol,menu')].reverse()) {
    const li = only(l), inner = li?.localName === 'li' ? only(li) : null;
    if (/^(ul|ol|menu)$/.test(inner?.localName)) l.replaceWith(inner);
  }
  return body;
}
function outline(body) {
  const out = [];
  for (const e of body.querySelectorAll('table,pre,a,img,code')) {
    if (e.localName === 'code' && e.closest('pre')) continue;
    if (e.closest('table') && e.localName !== 'table') continue; // Headers may repeat a cell.
    if (e.localName === 'a' && e.getAttribute('href') === 'https://e.org/t') continue; // Around a table: one link per cell.
    const around = [];
    for (let p = e.parentElement; p; p = p.parentElement) if (/^(li|blockquote)$/.test(p.localName)) around.unshift(p.localName);
    const what = { table: () => { const g = tableOf(e, () => true); return [g?.heads, g?.body]; }, pre: () => [listing(e.textContent)], a: () => [e.getAttribute('href'), flat(e.title), flat(e.textContent)],
      img: () => [e.getAttribute('src'), flat(e.alt), flat(e.title)], code: () => [flat(e.textContent)] }[e.localName]();
    out.push(JSON.stringify([around.join('>'), e.localName, ...what]));
  }
  // All running text too; a header may repeat a cell, so only without tables.
  if (!body.querySelector('table')) out.push(textOf(body).replace(/\s+/g, '').replaceAll('Thisordinaryparagraphgivestheextractor,whichwantsprose,enoughtexttokeepthearticle.', ''));
  return out;
}

/** Generated blocks: the Markdown must give back the outline of our own HTML exactly. */
async function generated(count, seed) {
  const make = generator(seed), dir = mkdtempSync(join(tmpdir(), 'roundtrip-')), failed = [], cases = Array.from({ length: count }, make);
  let at = 0, seen = 0;
  await Promise.all(Array.from({ length: 4 }, async (_, k) => {
    while (at < cases.length) {
      const i = at++, compat = i % 4 === 3, file = join(dir, `${k}.html`);
      writeFileSync(file, `<html><body><article>${filler}${cases[i]}${filler}</article></body></html>`);
      const r = await new Promise((done) => execFile(bin, [file, '--format', 'json', ...(compat ? ['--compat'] : [])], { timeout: 30000 }, (err, out) => {
        try { done(JSON.parse(out)); } catch { done({ markdown: '', content: '<pre>failed</pre>' }); }
      }));
      const want = outline(compat ? parse(asWritten(r.content)) : withoutEmptyBullets(parse(r.content))), got = outline(parse((compat ? PLAIN : EXTENDED).any.render(r.markdown)));
      seen += want.length;
      const bad = Math.max(want.length, got.length) && [...Array(Math.max(want.length, got.length)).keys()].find((j) => want[j] !== got[j]);
      if (want[bad] !== got[bad]) failed.push(`generated ${seed}/${i}${compat ? ' (compat)' : ''}: ${want[bad]}\n   != ${got[bad]}${process.argv.includes('--source') ? `\n   ${cases[i]}\n${r.markdown.split('\n').slice(2, -2).join('\n')}` : ''}`);
    }
  }));
  rmSync(dir, { recursive: true, force: true });
  console.log(`generated blocks ${count} compared parts ${seen} failures ${failed.length}`);
  return failed;
}

const output = (args) => new Promise((done) => execFile(bin, args, { timeout: 30000, maxBuffer: 1 << 28 }, (err, out) => done(out ?? '')));

// A title is text in the heading --with-title writes and in the --outline: nothing in it is live.
const TITLES = ['[b](javascript:x)', '<img src=x onerror=y>', '![a](http://t/p.png)', 'Learn C #', '##', 'One\n# two', '*a* _b_ `c` ~~d~~', '&lt;b&gt; &amp;copy;', '<!-- x', '[^1] $x$ $5', 'a\\', '- x', '[r]: http://t/', 'a <https://e.org/x>', '| a | b |'];
async function titles() {
  const failed = [], dir = mkdtempSync(join(tmpdir(), 'titles-')), file = join(dir, 'page.html');
  const filler = '<p>The river rose again in the night, and by morning, when the keeper came down, the lower field was gone, the fence with it, and the road.</p>'.repeat(6);
  for (const title of TITLES) for (const mode of [[], ['--compat']]) {
    const page = parse('');
    page.textContent = title;
    writeFileSync(file, `<html><head><meta property="og:title" content="${page.innerHTML.replaceAll('"', '&quot;')}"></head><body><article>${filler}</article></body></html>`);
    const { title: want } = JSON.parse(await output([file, '--format', 'json', ...mode]));
    for (const any of [PLAIN.any, EXTENDED.any, EXTENDED.raw]) {
      const h = parse(any.render(await output([file, '--with-title', ...mode]))).firstElementChild;
      if (h?.localName !== 'h1' || h.children.length || flat(h.textContent) !== flat(want)) failed.push(`title ${mode} ${JSON.stringify(title)}: ${h?.outerHTML}`);
      const p = parse(any.render(await output([file, '--outline', ...mode]))).firstElementChild;
      if (p.querySelector('*') || !flat(p.textContent).startsWith(`Title: ${flat(want)}`)) failed.push(`outline ${mode} ${JSON.stringify(title)}: ${p.outerHTML}`);
    }
  }
  rmSync(dir, { recursive: true, force: true });
  return failed;
}

// Cut output must read as the beginning of the full output: a split link, listing or emphasis
// would leave its marks in the text.
async function limits(names) {
  const failed = [];
  const read = (md) => {
    const body = parse(EXTENDED.any.render(md));
    for (const e of all(body, '.footnotes, .footnotes-sep, .footnote-ref')) e.remove();
    for (const e of all(body, 'img')) e.replaceWith(e.getAttribute('alt') ?? '');
    return body.textContent.replace(/\s+/g, '');
  };
  await Promise.all(names.map(async (name, k) => {
    const file = join(pages, name, 'source.html'), full = await output([file]), whole = read(full);
    for (const limit of [[1, 20, 48, 49, 60, 100, 300][k % 7], 150 + 37 * (k % 40), 1500 + 211 * (k % 9)]) {
      const cut = await output([file, '--max-chars', String(limit)]);
      if ([...full].length <= limit) { if (cut !== full) failed.push(`limit ${limit} ${name}: changed short output`); continue; }
      // A small limit has no room for the note.
      const at = cut.lastIndexOf('[Cut: ') < 0 && limit < 150 ? cut.length : cut.lastIndexOf('[Cut: ');
      if (at < 0 || !cut.trim() || [...cut].length > limit) failed.push(`limit ${limit} ${name}: ${[...cut].length} characters`);
      const got = read(cut.slice(0, at));
      if (!whole.startsWith(got)) { let i = 0; while (got[i] === whole[i]) i++; failed.push(`limit ${limit} ${name}: ${got.slice(i - 20, i + 60)} != ${whole.slice(i - 20, i + 60)}`); }
    }
  }));
  return failed;
}

// The outline must list exactly the headings a Markdown parser finds, each at its place.
async function outlines() {
  const failed = [], repro = join(here, '..', 'scale', 'repro');
  const files = [...readdirSync(pages).map((n) => join(pages, n, 'source.html')), ...readdirSync(repro).filter((n) => n.endsWith('.html')).map((n) => join(repro, n))];
  await Promise.all(Array.from({ length: Math.min(8, availableParallelism()) }, async () => {
    for (let file; (file = files.pop());) {
      const full = await output([file]), lines = full.split('\n'), chars = [...full];
      const want = EXTENDED.any.parse(full, {}).filter((t) => t.type === 'heading_open').map((t) => lines[t.map[0]]);
      const list = await output([file, '--outline']);
      const got = list.slice(list.indexOf('\n\n') + 2).split('\n').filter(Boolean).map((l) => /^(\d+): (.*)$/.exec(l) ?? [l, 0, l]);
      const bad = got.length !== want.length || got.some(([, at, text], i) => !want[i].endsWith(text) || !chars.slice(+at, +at + text.length + 1).join('').startsWith(text));
      if (bad) failed.push(`outline ${file.slice(-60)}: ${got.length} headings, not ${want.length}`);
    }
  }));
  return failed;
}

if (arg('--only') === 'generated') {
  const failed = await generated(+(arg('--count') ?? 400), +(arg('--seed') ?? 1));
  for (const f of failed.slice(0, 12)) console.log(f);
  process.exit(failed.length ? 1 : 0);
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
const picked = readdirSync(pages).filter((_, i) => i % 3 === 0);
const failures = [...await structure(), ...await titles(), ...await limits(picked), ...await outlines(), ...await generated(+(arg('--count') ?? 400), +(arg('--seed') ?? 1))];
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
