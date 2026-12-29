// The checks of one page. Pure functions: outputs in, findings out, so selftest.mjs can feed them
// output that is right and output that is broken on purpose. A finding is [signature, detail].
import { createRequire } from "node:module";
import { marked } from "marked";
const from = (dir) => createRequire(new URL(`../${dir}/package.json`, import.meta.url));
const parse5 = from("oracle")("parse5");
const MarkdownIt = from("markdown")("markdown-it");
const footnote = from("markdown")("markdown-it-footnote");
const texmath = from("markdown")("markdown-it-texmath");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const engine = { renderToString: (tex) => `<i>${esc(tex)}</i>` };
const make = (html) => {
  const m = new MarkdownIt({ html, maxNesting: 1000 }).use(footnote.default ?? footnote).use(texmath, { engine, delimiters: "dollars" });
  m.validateLink = () => true;
  m.normalizeLink = (u) => u;
  // markdown-it 14 leaves escaped characters out of an alt text.
  const alt = m.renderer.renderInlineAsText.bind(m.renderer);
  m.renderer.renderInlineAsText = (tokens, options, env) => alt(tokens.map((t) => (t.type === "text_special" ? { ...t, type: "text" } : t)), options, env);
  return m;
};
const SAFE = make(false), RAW = make(true);
export const KEYS = ["ok", "title", "byline", "siteName", "image", "publishedTime", "excerpt", "lang", "dir", "length", "readingTimeMin", "textContent", "content", "markdown"];
const META = KEYS.slice(0, 9);
const clip = (s, n = 160) => { s = String(s); return s.length > n ? `${s.slice(0, n)}…` : s; };
export const words = (s) => s.toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];

export function overlap(a, b) {
  const have = new Map();
  for (const w of b) have.set(w, (have.get(w) ?? 0) + 1);
  let both = 0;
  const extra = [];
  for (const w of a) { const n = have.get(w) ?? 0; if (n) { both++; have.set(w, n - 1); } else if (extra.length < 40) extra.push(w); }
  const lost = [];
  for (const [w, n] of have) if (n > 0 && lost.length < 40) lost.push(w);
  const p = a.length ? both / a.length : b.length ? 0 : 1, r = b.length ? both / b.length : a.length ? 0 : 1;
  return { p, r, f1: p + r ? (2 * p * r) / (p + r) : 0, extra, lost };
}

const BLOCK = /^(address|article|aside|blockquote|br|button|caption|center|dd|details|dialog|div|dl|dt|fieldset|figcaption|figure|footer|form|h\d|header|hr|iframe|img|input|legend|li|main|nav|ol|option|p|pre|s|section|select|summary|svg|table|tbody|td|text|textarea|tfoot|th|thead|title|tr|tspan|ul|video|audio|object|picture|math)$/;
const kids = (n) => (n.tagName === "template" && n.content ? n.content.childNodes : n.childNodes) ?? [];
/** Every node in document order, without recursion: enter(node), leave(node). */
export function walk(root, enter, leave = () => {}) {
  const stack = [[root, false]];
  while (stack.length) {
    const [n, done] = stack.pop();
    if (done) { leave(n); continue; }
    if (enter(n) === false) continue;
    stack.push([n, true]);
    const c = kids(n);
    for (let i = c.length - 1; i >= 0; i--) stack.push([c[i], false]);
  }
}
const attr = (n, k) => n.attrs?.find((a) => a.name === k)?.value;
const HIDDEN = new Set(["script", "style", "noscript", "template"]);
/** Text with a space at every block edge; image alt texts apart. */
export function visible(root, alts = false, skip = () => false) {
  const out = [], edge = (n) => { if (BLOCK.test(n.tagName ?? "")) out.push(" "); };
  walk(root, (n) => {
    if (HIDDEN.has(n.tagName) || skip(n)) return false;
    edge(n);
    if (n.nodeName === "#text") out.push(n.value);
    if (alts && n.tagName === "img" && attr(n, "alt")) out.push(` ${attr(n, "alt")} `);
  }, edge);
  return out.join("");
}
const textOf = (n) => { const o = []; walk(n, (x) => { if (x.nodeName === "#text") o.push(x.value); }); return o.join(""); };
export const fragment = (html) => parse5.parseFragment(html);
const find = (root, tag) => { const o = []; walk(root, (n) => { if (n.tagName === tag) o.push(n); }); return o; };

const scheme = (u) => /^([a-z][a-z0-9+.-]*):/.exec(String(u).replace(/[\u0000-\u0020]/g, "").toLowerCase())?.[1];
const badUrl = (u) => { const s = scheme(u); return ["javascript", "vbscript", "blob", "file"].includes(s) || (s === "data" && !/^data:image\/(png|gif|jpe?g|webp|avif|bmp|heic|heif|octet-stream|x-icon|vnd)/i.test(String(u).replace(/\s/g, ""))); };

export function checkHtml(html) {
  const out = [], root = fragment(html);
  const BAD = new Set(["script", "object", "embed", "applet", "style", "base", "meta", "link", "template", "noscript", "frame", "frameset"]);
  const VIDEO = /\/\/(www\.)?((dailymotion|youtube|youtube-nocookie|player\.vimeo|v\.qq|bilibili|live.bilibili)\.com|(archive|upload\.wikimedia)\.org|player\.twitch\.tv)/i;
  walk(root, (n) => {
    if (!n.tagName) return;
    const video = n.attrs.some((a) => VIDEO.test(a.value));
    if (BAD.has(n.tagName) && !(video && /^(embed|object)$/.test(n.tagName))) out.push([`html:<${n.tagName}>`, clip(parse5.serializeOuter(n))]);
    if (n.tagName === "iframe" && !video) out.push(["html:iframe not allowed", clip(attr(n, "src"))]);
    for (const a of n.attrs) {
      const k = (a.prefix ? `${a.prefix}:` : "") + a.name;
      if (/^on/.test(k)) out.push(["html:event handler", `${n.tagName} ${k}`]);
      if (k === "srcdoc" || k === "formaction") out.push([`html:${k}`, n.tagName]);
      if (/^(href|src|xlink:href|action|poster|background|data|cite|srcset|longdesc|dynsrc|lowsrc)$/.test(k) && badUrl(a.value)) out.push([`html:unsafe ${k} ${scheme(a.value)}:`, clip(a.value, 80)]);
    }
  });
  const again = parse5.serialize(root);
  // parse5 writes a carriage return bare and leaves out the newline a parser drops after these tags.
  const kept = again.replace(/\r/g, "&#13;").replace(/<(pre|textarea|listing)\b([^>]*)>\n/g, "<$1$2>\n\n");
  if (parse5.serialize(fragment(kept)) !== again) out.push(["html:changes when parsed twice", ""]);
  return { out, root };
}

const strip = (line) => line.replace(/^[\s>]*/, "");
const bars = (line) => (strip(line).replace(/\\./g, "").match(/\|/g) ?? []).length;
export function structure(md, prefix) {
  const out = [], lines = md.split("\n"), tokens = SAFE.parse(md, {});
  for (const t of tokens) {
    if (t.type === "fence") {
      const close = strip(lines[t.map[1] - 1] ?? "").trim();
      if (t.map[1] - t.map[0] < 2 || !close.startsWith(t.markup) || /[^`~]/.test(close)) out.push([`${prefix}:fence not closed`, clip(lines[t.map[0]])]);
    }
    if (t.type === "table_open") {
      const n = bars(lines[t.map[0]]);
      for (let i = t.map[0]; i < t.map[1]; i++) if (bars(lines[i]) !== n) { out.push([`${prefix}:table columns`, clip(lines[i])]); break; }
    }
  }
  return { out, tokens };
}
const inline = (tokens) => tokens.flatMap((t) => (t.children ? [t, ...t.children] : [t]));

const before = (n) => { const all = kids(n.parentNode).filter((x) => x.tagName); return all[all.indexOf(n) - 1]; };
/** `shown` without the copies a table header makes: a header over several columns is written in each. */
function once(shown, plain, header) {
  const count = (list) => { const m = new Map(); for (const w of list) m.set(w, (m.get(w) ?? 0) + 1); return m; };
  const a = count(shown), b = count(plain), drop = count(header);
  for (const [w, n] of drop) drop.set(w, Math.min(n - 1, Math.max(0, a.get(w) - Math.max(b.get(w) ?? 0, 1))));
  return shown.filter((w) => { const n = drop.get(w) ?? 0; if (n > 0) drop.set(w, n - 1); return n <= 0; });
}

export function checkMarkdown(md, text, htmlRoot) {
  const { out, tokens } = structure(md, "md");
  const safe = SAFE.render(md), root = fragment(safe);
  if (RAW.render(md) !== safe) {
    const t = inline(RAW.parse(md, {})).find((x) => x.type === "html_block" || x.type === "html_inline");
    out.push(["md:raw HTML (markdown-it)", clip(t?.content)]);
  }
  let raw, bad;
  try {
    marked.walkTokens(marked.lexer(md), (t) => {
      if (t.type === "html") raw ??= t.raw;
      if ((t.type === "link" || t.type === "image") && badUrl(t.href)) bad ??= t.href;
    });
  } catch (e) { out.push(["md:marked throws", clip(e.message)]); }
  if (raw) out.push(["md:raw HTML (marked)", clip(raw)]);
  if (bad) out.push([`md:unsafe link ${scheme(bad)}:`, clip(bad)]);
  if (/data:image\/[^\s)>]{1100,}/i.test(md)) out.push(["md:large data image", ""]);
  // Small pictures written into the page keep their address; the check above limits their size.
  const blob = /(?<![\w/:.%+=&?#-])[A-Za-z0-9+/]{400,}={0,2}/.exec(md.replace(/data:image\/[^\s)>]*/gi, ""));
  if (blob && !/^(.)\1+$/.test(blob[0])) out.push(["md:long unbroken token", clip(blob[0], 60)]);
  // What only one of the two forms has by design: "[image: …]", "[deleted: …]", the
  // links listed after a listing, the name of a video or frame, and the number a renderer gives a note.
  const ours = (s) => s.replace(/\[(image|deleted): ?/g, " ").replace(/\uFE0E|\uFE0F/g, ""), listed = (n) => (n.tagName === "p" && /^Links: /.test(textOf(n)) && before(n)?.tagName === "pre") || (n.tagName === "a" && /^(iframe|video|audio|embed)$/.test(textOf(n)));
  const notes = new Set([...md.matchAll(/\[\^([^\]\s]+)\]/g)].map((m) => m[1]));
  const plain = words(ours(text.replace(/\[([^\]\s[]+)\]/g, (all, name) => (notes.has(name) ? " " : all)))), shown = once(words(ours(visible(root, true, listed))), plain, find(root, "th").flatMap((h) => words(visible(h, true))));
  let f = overlap(shown, plain);
  // Text writes out the numbers of an ordered list; the HTML of a renderer does not hold them.
  const wordy = (w) => !/^\d{1,4}$/.test(w), g = overlap(shown.filter(wordy), plain.filter(wordy));
  if (g.f1 > f.f1) f = g;
  if (f.f1 < 0.99 && Math.max(shown.length, plain.length) * (1 - f.f1) > 1.5) out.push(["md:words differ from text", `f1=${f.f1.toFixed(3)} md+ ${f.extra.slice(0, 8)} text+ ${f.lost.slice(0, 8)}`]);
  // What the HTML of the same extraction shows must be in the Markdown.
  const urls = (r, tag, key, but = new Set()) => new Set(find(r, tag).filter((n) => !but.has(n)).map((n) => attr(n, key)).filter(Boolean).map((u) => { try { u = new URL(u).href; } catch {} try { return decodeURI(u); } catch { return u; } }));
  const have = urls(root, "a", "href"), pics = urls(root, "img", "src");
  // A browser shows what stands inside a video or audio element only when it cannot play it.
  const fallback = new Set(["video", "audio"].flatMap((t) => find(htmlRoot, t)).flatMap((v) => [...find(v, "a"), ...find(v, "img")]));
  // Letters drawn in a picture are not the words of a link or an item.
  const drawing = (n) => n.tagName === "svg";
  const lostLinks = find(htmlRoot, "a").filter((a) => !fallback.has(a) && /^https?:/.test(attr(a, "href") ?? "") && visible(a, false, drawing).trim() && !badUrl(attr(a, "href")));
  const miss = [...new Set(lostLinks.map((a) => { let u = attr(a, "href"); try { u = new URL(u).href; } catch {} try { return decodeURI(u); } catch { return u; } }))].filter((u) => !have.has(u) && !/#/.test(u));
  if (miss.length) out.push(["md:link lost", `${miss.length}/${lostLinks.length} ${clip(miss[0])}`]);
  const imgs = [...urls(htmlRoot, "img", "src", fallback)].filter((u) => /^https?:/.test(u) && !pics.has(u));
  if (imgs.length) out.push(["md:image lost", `${imgs.length} ${clip(imgs[0])}`]);
  // `^` and `_` mark raised and lowered text, and a note mark `[^1]` stands for the page's `1`.
  const line = (s) => squeeze(s).replace(/\[\^?([^\[\]]{1,60})\]/g, "$1").replace(/[\^_]/g, "");
  const squeeze = (s) => s.replace(/\s+/g, ""), code = squeeze(tokens.filter((t) => t.type === "fence" || t.type === "code_block").map((t) => t.content).join("")), all = squeeze(visible(root));
  // A listing in a cell is written as inline code, as a table row is one line.
  const celled = new Set(["td", "th"].flatMap((t) => find(htmlRoot, t)).flatMap((c) => find(c, "pre")));
  for (const p of find(htmlRoot, "pre")) {
    const s = squeeze(textOf(p));
    if (celled.has(p) && all.includes(s)) continue;
    if (s && !code.includes(s)) { out.push([all.includes(s) ? "md:pre not a code block" : "md:pre text changed", clip(textOf(p).trim(), 100)]); break; }
  }
  const pres = new Set(find(htmlRoot, "pre").flatMap((p) => ["h1", "h2", "h3", "h4", "h5", "h6", "li"].flatMap((x) => find(p, x))));
  const heads = line(find(root, "h1").concat(...["h2", "h3", "h4", "h5", "h6"].map((h) => find(root, h))).map((h) => visible(h)).join("\n"));
  for (const h of ["h1", "h2", "h3", "h4", "h5", "h6"].flatMap((x) => find(htmlRoot, x))) {
    // A listing is written as it stands, so what lies in it is neither a heading nor a list.
    if (pres.has(h) || find(h, "li").length > 1) continue;
    const s = line(visible(h));
    if (s && !heads.includes(s)) { out.push([line(visible(root)).includes(s) ? "md:heading not a heading" : "md:heading text changed", clip(visible(h).trim(), 100)]); break; }
  }
  // An item with nothing but a list is written as that list.
  const wraps = (l) => { const c = (l.childNodes ?? []).filter((n) => n.tagName || n.value?.trim()); return c.length === 1 && /^(ul|ol|menu)$/.test(c[0].tagName); };
  const items = find(htmlRoot, "li").filter((l) => !wraps(l) && !pres.has(l) && visible(l, false, drawing).trim()).length, got = find(root, "li").length;
  if (items > 4 && got < items * 0.8 && !find(htmlRoot, "table").length) out.push(["md:list items lost", `${got}/${items}`]);
  if (tokens.some((t) => t.type === "code_block") ) out.push(["md:indented code", clip(tokens.find((t) => t.type === "code_block").content)]);
  return out;
}

export function checkJson(j, meta, outs) {
  const out = [], keys = Object.keys(j);
  if (keys.join() !== KEYS.join()) out.push(["json:keys", keys.join()]);
  for (const k of ["title", "byline", "siteName", "image", "publishedTime", "excerpt", "lang", "dir"]) if (j[k] !== null && typeof j[k] !== "string") out.push(["json:type", k]);
  for (const k of ["textContent", "content", "markdown"]) if (typeof j[k] !== "string") out.push(["json:type", k]);
  if (typeof j.ok !== "boolean") out.push(["json:type", "ok"]);
  if (j.length !== j.textContent.length) out.push(["json:length", `${j.length} != ${j.textContent.length}`]);
  if (j.ok !== !!j.textContent.trim()) out.push(["json:ok flag", `${j.ok}, ${j.textContent.length} units`]);
  if (!Number.isInteger(j.readingTimeMin) || j.readingTimeMin < 0 || (j.ok && !j.readingTimeMin) || j.readingTimeMin > j.length / 150 + 2) out.push(["json:reading time", `${j.readingTimeMin} for ${j.length}`]);
  for (const k of META) if (j[k] !== meta[k]) out.push(["json:metadata-only differs", `${k}: ${clip(j[k], 60)} / ${clip(meta[k], 60)}`]);
  if (Object.keys(meta).join() !== META.join()) out.push(["json:metadata-only keys", Object.keys(meta).join()]);
  if (j.markdown.trimEnd() !== outs.md.trimEnd()) out.push(["json:markdown differs from --format md", ""]);
  if (j.content.trimEnd() !== outs.html.trimEnd()) out.push(["json:content differs from --format html", ""]);
  return out;
}

export function checkOutline(outline, md) {
  const out = [], chars = [...md];
  if (!md.trim()) return out; // No article: only the metadata, without a count.
  const cut = outline.indexOf("\n\n"), rows = cut < 0 ? [] : outline.slice(cut + 2).split("\n").filter(Boolean);
  const total = /^Characters: (\d+)$/m.exec(outline)?.[1];
  if (total === undefined || Math.abs(total - chars.length) > 1) out.push(["outline:character count", `${total} != ${chars.length}`]);
  for (const r of rows) {
    const m = /^(\d+): (.*)$/s.exec(r);
    if (!m) { out.push(["outline:bad line", clip(r)]); break; }
    const t = [...m[2]], at = +m[1];
    if (chars.slice(at, at + t.length).join("") !== m[2]) { out.push(["outline:offset", `${clip(r, 80)} / ${clip(chars.slice(at, at + t.length).join(""), 80)}`]); break; }
    // A heading may open a list item or a quote.
    const line = chars.slice(chars.lastIndexOf("\n", at - 1) + 1, at).join("");
    if (at && !/^(\s|>|[-*+] |\d+[.)] |\[\^[^\]]+\]: )*$/.test(line)) out.push(["outline:not at line start", `${clip(line, 60)} before ${clip(r)}`]);
  }
  const heads = SAFE.parse(md, {}).filter((t) => t.type === "heading_open").length;
  if (heads !== rows.length) out.push(["outline:heading count", `${rows.length} rows, ${heads} headings`]);
  return out;
}

// If the first link or picture will not fit, the renderer can show just the
// opening line's text. Check that text independently with markdown-it.
function openingText(body, md, room) {
  if (!body || body.includes("\n") || room <= 0) return false;
  let linked = false;
  for (const line of md.split("\n")) {
    if (!line.trim() || /^(---|___)$/.test(line)) continue;
    if (line.includes("](") && [...line].length > room) linked = true;
    if (!linked) return false;
    const root = fragment(SAFE.render(line));
    const text = visible(root, true).replace(/\s+/g, " ").trim();
    if (text) return body === text || ([...body].length >= room - 2 && text.startsWith(body));
  }
  return false;
}

export function checkMax(cut, md, limit) {
  const out = [], n = [...cut.trimEnd()].length;
  if (n > limit) out.push(["max:too long", `${n} > ${limit}`]);
  const m = /\n*\[Cut: the first (\d+) of (\d+) characters are shown\.\]\s*$/.exec(cut);
  // Too short a limit for the note (under about 100 characters) leaves it out.
  if (!m) {
    const body = cut.trimEnd();
    if (body !== md.trimEnd() && !(limit < 110 && (md.startsWith(body) || openingText(body, md, limit)))) out.push(["max:no note but different", ""]);
    return out;
  }
  const body = cut.slice(0, m.index).trimEnd();
  // The marks that close cut emphasis are added, not counted.
  const added = /[*~`]*$/.exec(body)[0].length;
  if (!md.startsWith(body) && !md.startsWith(body.slice(0, body.length - added)) && !openingText(body, md, limit - m[0].length)) out.push(["max:not a prefix", ""]);
  // Only where the blocks before it would leave more than half of the room empty is a block cut.
  else if (body.lastIndexOf("\n\n") * 2 >= limit - m[0].trim().length - 2 && md[body.length] !== "\n") out.push(["max:cut inside a line", clip(body.slice(-60))]);
  if (+m[1] > [...body].length + 2 || +m[1] < [...body].length - added - 2) out.push(["max:note count", `${m[1]} != ${[...body].length}`]);
  out.push(...structure(body, "max").out.filter(([s]) => s !== "max:table columns"));
  return out;
}

export function checkNoLinks(md) {
  const out = [];
  for (const t of inline(SAFE.parse(md, {}))) if (t.type === "link_open" || t.type === "image") { out.push(["nolinks:link or image left", clip(t.attrGet(t.type === "image" ? "src" : "href"))]); break; }
  return out;
}

/**
 * Words of `text` that `have` lacks. `^` and `_` mark raised and lowered text, so a mark may stand for
 * nothing (`1^er` for a page's `1er`), but the page's own `period_id` must not come out as `periodid`:
 * each mark may join or part the words beside it, and only the text may do so, never the page.
 */
export function unknown(text, have) {
  const known = (w) => have.has(w) || /^(\d{1,4}|deleted)$/.test(w), odd = new Set(); // List numbers and "[deleted: …]" are ours.
  for (const [run] of text.toLowerCase().matchAll(/[\p{L}\p{N}\p{M}^_]+/gu)) {
    const parts = run.split(/[\^_]+/).filter(Boolean);
    if (parts.every(known)) continue;
    const ends = [true]; // ends[i]: the first i parts can be read as words of the page
    for (let i = 1; i <= parts.length; i++) for (let k = i - 1; k >= 0 && i - k <= 12 && !ends[i]; k--) ends[i] = ends[k] && known(parts.slice(k, i).join(""));
    if (!ends[parts.length]) for (const w of parts) if (!known(w)) odd.add(w);
  }
  return [...odd];
}

/** Words of the output that the page does not have: glued, cut or wrongly decoded words. */
export function checkWords(j, text, c, source, doc) {
  const out = [], have = new Set(words(visible(doc)));
  walk(doc, (n) => {
    if (n.nodeName === "#text") for (const w of words(n.value)) have.add(w);
    for (const a of n.attrs ?? []) if (a.value.length < 5000) for (const w of words(a.value)) have.add(w);
  });
  const odd = unknown(text.replace(/\[image: ?/g, " "), have);
  const theirs = new Set(words(visible(fragment(c.content))));
  if (odd.length) out.push([`text:words not in the page${odd.every((w) => theirs.has(w)) ? " (compat too)" : ""}`, `${odd.length}: ${odd.slice(0, 6).join(" ")}`]);
  // A page may write the character itself, or half of a surrogate pair, as a reference.
  const lost = (s) => (s.match(/\uFFFD|&#(x(fffd|d[89a-f][\da-f]{2})|65533|5(5[3-9]|6\d|7[0-2])\d\d|573[0-3]\d|5734[0-3]);/gi) ?? []).length;
  if (lost(j.textContent) > lost(source)) out.push(["text:decoding damage", `${lost(j.textContent)} replacement characters`]);
  return out;
}

export function checkQuality(j, c, doc, bytes) {
  const out = [], a = words(j.textContent), b = words(c.textContent), f = overlap(a, b);
  const delta = Math.abs(a.length - b.length) / Math.max(b.length, 1);
  if ((delta > 0.1 || f.f1 < 0.9) && Math.abs(a.length - b.length) > 20) out.push([a.length < b.length ? (a.length ? "guard:default shorter" : "guard:default empty") : b.length ? "guard:default longer" : "guard:compat empty", `${a.length} / ${b.length} words f1=${f.f1.toFixed(2)}`]);
  const root = fragment(j.content);
  let linked = 0;
  for (const l of find(root, "a")) linked += words(visible(l)).length;
  if (a.length > 60 && linked / a.length > 0.6) out.push(["suspect:mostly links", `${linked}/${a.length}`]);
  const page = words(visible(doc)).length;
  if (!j.ok && page > 300) out.push(["suspect:no article", `${page} words in the page`]);
  if (!j.title && find(doc, "title").some((t) => textOf(t).trim())) out.push(["suspect:no title", ""]);
  // Only a listing the article has can lose its language.
  const flat = (n) => textOf(n).replace(/\s+/g, ""), listed = new Set(find(root, "pre").map(flat));
  const lang = find(doc, "pre").some((p) => listed.has(flat(p)) && [p, ...find(p, "code")].some((n) => /\blang(uage)?-(?!none|plain|text)[a-z]/i.test(attr(n, "class") ?? "")));
  if (lang && /^```\s*$/m.test(j.markdown) && !/^```\w/m.test(j.markdown)) out.push(["suspect:code language lost", ""]);
  return { out, stat: { words: a.length, compatWords: b.length, f1: +f.f1.toFixed(4), page, linked } };
}
export { parse5 };
