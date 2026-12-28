import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { Readability } from "@mozilla/readability";
import { JSDOM, VirtualConsole } from "jsdom";

// Held-out differential fuzz: mutates the fixtures and compares the CLI with a live
// @mozilla/readability run on the same mutated bytes, field by field.
// Usage: node mutate.mjs --bin <exe> --fixtures <dir> [--rounds 1] [--seed 1] [--keep <dir>] [--min-exact 0] [--shard 0/1]
const args = process.argv.slice(2);
const flag = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const bin = path.resolve(flag("--bin", ""));
const fixtures = flag("--fixtures", "");
const rounds = Number(flag("--rounds", "1"));
const keep = flag("--keep", "");
const minExact = Number(flag("--min-exact", "0"));
const seed = Number(flag("--seed", "1"));
const [shard, shards] = flag("--shard", "0/1").split("/").map(Number);
let state = 0;
const rnd = (n) => {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) % Math.max(1, n);
};

const TAGS = ["div", "p", "span", "b", "a", "li", "ul", "td", "table", "section", "h2", "article", "form", "pre", "blockquote"];
const NAMES = ["comment", "sidebar", "content", "share", "footer", "article-body", "hidden", "ad-break", "byline", "main"];
// round 0 leaves the page unmutated
function mutate(src, round) {
  const steps = round === 0 ? 0 : 1 + rnd(12);
  let toks = src.match(/<[^>]*>|[^<]+|</g) ?? [];
  for (let i = 0; i < steps && toks.length > 0; i += 1) {
    const at = rnd(toks.length);
    const op = rnd(9);
    if (op === 0) toks.splice(at, 1);
    else if (op === 1) toks.splice(at, rnd(200));
    else if (op === 2) toks.splice(at, 0, `<${TAGS[rnd(TAGS.length)]}>`);
    else if (op === 3) toks.splice(at, 0, `</${TAGS[rnd(TAGS.length)]}>`);
    else if (op === 4) toks.splice(at, 0, ...toks.slice(rnd(toks.length)).slice(0, rnd(100)));
    else if (op === 5) toks.splice(at, 0, `<div class="${NAMES[rnd(NAMES.length)]}">`);
    else if (op === 6) toks[at] = toks[at].replace(/class="[^"]*"/, `class="${NAMES[rnd(NAMES.length)]}"`);
    else if (op === 7 && rnd(6) === 0) toks = toks.slice(0, Math.max(1, at));
    else if (op === 8) toks[at] = toks[at].replace(/"/, "");
  }
  return toks.join("");
}

// Comments are dropped and quotes and attribute angle brackets are escaped by design; ignore only those.
const canon = (h) =>
  h.replace(/<!--[\s\S]*?-->/g, "")
    .replace(/&#39;/g, "'")
    .replace(/="[^"]*"/g, (v) => v.replace(/&lt;/g, "<").replace(/&gt;/g, ">"))
    .replace(/&quot;/g, '"');

// The CLI's deliberate safety removal (clean.blood sanitize), applied to the reference tree only,
// so anything unsafe the CLI lets through still shows up as a difference.
const UNSAFE_TAGS = new Set(["script", "style", "noscript", "template", "link", "meta", "base", "animate", "animatemotion", "animatetransform", "set"]);
const URL_ATTRS = new Set(["href", "src", "poster", "action", "formaction", "xlink:href", "data", "cite", "background"]);
const safeUrl = (value, image) => {
  const url = value.replace(/[\u0000-\u0020]/g, "").toLowerCase();
  const scheme = url.match(/^([^/?#]*?):/)?.[1];
  if (scheme === undefined || ["http", "https", "mailto", "tel", "ftp"].includes(scheme)) return true;
  return image && url.startsWith("data:image/") && !url.startsWith("data:image/svg");
};
const safeAttr = (tag, name, value) => {
  const key = name.toLowerCase();
  if (/[\u0000-\u0020"'<>/=]/.test(name) || key.startsWith("on") || key === "srcdoc" || key === "ping") return false;
  if (key === "srcset" || key === "imagesrcset") {
    return [...value.matchAll(/[\s,]*(\S*[^\s,])(?:,+|[^,]*)/g)].every((m) => safeUrl(m[1], tag === "img"));
  }
  return !URL_ATTRS.has(key) || safeUrl(value, tag === "img" && key === "src");
};
const sanitized = (root) => {
  for (const el of [...root.querySelectorAll("*")]) {
    if (UNSAFE_TAGS.has(el.localName.toLowerCase())) el.remove();
    else for (const a of [...el.attributes]) if (!safeAttr(el.localName, a.name, a.value)) el.removeAttributeNode(a);
  }
  return root.innerHTML;
};
const FIELDS = ["ok", "title", "byline", "siteName", "publishedTime", "excerpt", "lang", "dir", "length", "textContent"];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bleed-"));
const bad = {};
let total = 0;
let exact = 0;
let crashed = 0;
let contentSame = 0;
for (const [index, name] of fs.readdirSync(fixtures).sort().entries()) {
  if (index % shards !== shard) continue;
  const src = fs.readFileSync(path.join(fixtures, name, "source.html"), "utf8").replace(/^\uFEFF/, "");
  for (let r = 0; r < rounds; r += 1) {
    // Seeded per page, so results do not depend on sharding.
    state = (seed * 1000003 + index * 1009 + r) >>> 0;
    const html = mutate(src, r);
    const file = path.join(tmp, "page.html");
    fs.writeFileSync(file, html);
    let ref;
    try {
      const dom = new JSDOM(html.toWellFormed(), { url: "https://example.com/", virtualConsole: new VirtualConsole() });
      // Code language classes are preserved by design.
      const classesToPreserve = html.match(/\b(?:language|lang)-[^\s"'<>]+/g) ?? [];
      ref = new Readability(dom.window.document, { serializer: (el) => el, classesToPreserve }).parse();
      if (ref) ref.content = sanitized(ref.content);
      dom.window.close();
    } catch {
      continue;
    }
    total += 1;
    const p = spawnSync(bin, [file, "--format", "json", "--url", "https://example.com/"], { encoding: "utf8", maxBuffer: 1 << 27, timeout: 20000 });
    const id = `${name}-${r}`;
    if (p.status !== 0) {
      crashed += 1;
      console.log(`CRASH ${id}: ${p.status} ${String(p.stderr).slice(0, 200)}`);
      if (keep) fs.writeFileSync(path.join(keep, `${id}.html`), html);
      continue;
    }
    const got = JSON.parse(p.stdout);
    const want = ref ? { ok: true, ...ref } : { ok: false };
    const cols = ref ? FIELDS : ["ok"];
    const diff = cols.filter((k) => (got[k] || null) !== (want[k] || null));
    if (ref && canon(got.content) === canon(want.content)) contentSame += 1;
    else if (ref && keep) {
      fs.writeFileSync(path.join(keep, `${id}.html`), html);
      fs.writeFileSync(path.join(keep, `${id}.got`), canon(got.content));
      fs.writeFileSync(path.join(keep, `${id}.want`), canon(want.content));
    }
    if (diff.length === 0) exact += 1;
    else {
      for (const k of diff) (bad[k] ??= []).push(id);
      if (keep) fs.writeFileSync(path.join(keep, `${id}.html`), html);
    }
  }
}
fs.rmSync(tmp, { recursive: true, force: true });
const pct = total ? (exact / total) * 100 : 0;
console.log(`MUTATION: ${total} pages | crashed=${crashed} | exact=${exact} (${pct.toFixed(1)}%) | sameHtml=${contentSame}`);
for (const [k, v] of Object.entries(bad)) console.log(`  ${k}: ${v.length} e.g. ${v.slice(0, 5).join(", ")}`);
process.exit(crashed > 0 || pct < minExact ? 1 : 0);
