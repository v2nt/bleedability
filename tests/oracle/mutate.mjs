import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { Readability } from "@mozilla/readability";
import { JSDOM, VirtualConsole } from "jsdom";
import { sanitized } from "./sanitize.mjs";

// Held-out differential fuzz: mutates the fixtures and compares the CLI with a live
// @mozilla/readability run on the same mutated bytes, field by field.
// Round 0 (the unmutated baseline) always runs and is counted on its own; --rounds N adds N mutation rounds.
const USAGE = `Usage: node mutate.mjs --bin <exe> --fixtures <dir> [--rounds 1] [--seed 1] [--shard 0/1] [--keep <dir>]
  [--min-exact pct] [--min-changed count] [--timeout ms] [--out report.json]`;
const die = (msg) => {
  console.error(`${msg}\n${USAGE}`);
  process.exit(2);
};
const VALUE_FLAGS = ["--bin", "--fixtures", "--rounds", "--seed", "--shard", "--keep", "--min-exact", "--min-changed", "--timeout", "--out"];
const args = process.argv.slice(2);
const opt = {};
for (let i = 0; i < args.length; i += 2) {
  if (!VALUE_FLAGS.includes(args[i]) || i + 1 >= args.length) die(`unknown or incomplete argument: ${args[i]}`);
  opt[args[i]] = args[i + 1];
}
const num = (name, fallback) => {
  const v = Number(opt[name] ?? fallback);
  if (opt[name] === "" || !Number.isFinite(v) || v < 0) die(`${name} needs a non-negative number`);
  return v;
};
if (!opt["--bin"] || !opt["--fixtures"]) die("--bin and --fixtures are required");
const bin = path.resolve(opt["--bin"]);
const fixtures = opt["--fixtures"];
const keep = opt["--keep"] ?? "";
const rounds = num("--rounds", 1);
const seed = num("--seed", 1);
const minExact = num("--min-exact", 0);
const minChanged = num("--min-changed", 0);
const timeout = num("--timeout", 20000);
const [shard, shards] = (opt["--shard"] ?? "0/1").split("/").map(Number);
if (!Number.isInteger(rounds)) die("--rounds needs a whole number");
if (!Number.isInteger(shards) || !Number.isInteger(shard) || shard < 0 || shard >= shards) die("--shard needs i/n with 0 <= i < n");
if (keep) fs.mkdirSync(keep, { recursive: true });
let state = 0;
const rnd = (n) => {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) % Math.max(1, n);
};

const TAGS = ["div", "p", "span", "b", "a", "li", "ul", "td", "table", "section", "h2", "article", "form", "pre", "blockquote"];
const NAMES = ["comment", "sidebar", "content", "share", "footer", "article-body", "hidden", "ad-break", "byline", "main"];
// Round 0 leaves the page unmutated.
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

const FIELDS = ["ok", "title", "byline", "siteName", "publishedTime", "excerpt", "lang", "dir", "length", "textContent"];
const NORMALIZED = [
  "exact compares " + FIELDS.join(", ") + "; HTML content is not part of it and is reported separately",
  "a missing value, null, empty string, 0 and false are treated as equal",
  "when the reference finds no article only ok is compared, and the page is left out of the HTML denominator",
  "HTML ignores comments and the escaping of quotes and of < > inside attributes",
  "the reference tree has the CLI's safety removals applied (sanitize.mjs) and keeps language-*/lang-* classes",
  "input is converted to well-formed UTF-16 and a leading BOM is dropped before the reference parses it",
  "inputs on which the reference throws are not compared",
];
const counters = () => ({ attempts: 0, referenceExceptions: 0, referenceNull: 0, compared: 0, crashed: 0, exact: 0, htmlCompared: 0, htmlSame: 0 });
const baseline = counters();
const mutation = { ...counters(), noopEdits: 0, duplicates: 0, distinctChanged: 0 };
const bad = {};
const failed = [];
const corpus = createHash("sha256");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bleed-"));
const names = fs.readdirSync(fixtures, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
for (const [index, name] of names.entries()) {
  const src = fs.readFileSync(path.join(fixtures, name, "source.html"), "utf8").replace(/^\uFEFF/, "");
  corpus.update(name).update("\0").update(src).update("\0");
  if (index % shards !== shard) continue;
  const seen = new Set();
  for (let r = 0; r <= rounds; r += 1) {
    const stats = r === 0 ? baseline : mutation;
    // Seeded per page, so results do not depend on sharding.
    state = (seed * 1000003 + index * 1009 + r) >>> 0;
    const html = mutate(src, r);
    stats.attempts += 1;
    if (r > 0) {
      const digest = createHash("sha256").update(html).digest("hex");
      if (html === src) mutation.noopEdits += 1;
      else if (seen.has(digest)) mutation.duplicates += 1;
      else mutation.distinctChanged += 1;
      seen.add(digest);
    }
    // jsdom frees a closed window only once the event loop turns; without this the heap grows with every page.
    await new Promise((resolve) => setImmediate(resolve));
    const id = `${name}-${r}`;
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
      stats.referenceExceptions += 1;
      continue;
    }
    stats.compared += 1;
    if (!ref) stats.referenceNull += 1;
    const p = spawnSync(bin, [file, "--compat", "--format", "json", "--url", "https://example.com/"], { encoding: "utf8", maxBuffer: 1 << 27, timeout, killSignal: "SIGKILL" });
    let got;
    try {
      if (!p.error && p.status === 0) got = JSON.parse(p.stdout);
    } catch {
      got = undefined;
    }
    if (!got) {
      stats.crashed += 1;
      failed.push(id);
      console.log(`CRASH ${id}: ${p.error?.code ?? p.status} ${String(p.stderr).slice(0, 200)}`);
      if (keep) fs.writeFileSync(path.join(keep, `${id}.html`), html);
      continue;
    }
    const want = ref ? { ok: true, ...ref } : { ok: false };
    const cols = ref ? FIELDS : ["ok"];
    const diff = cols.filter((k) => (got[k] || null) !== (want[k] || null));
    if (ref) {
      stats.htmlCompared += 1;
      if (canon(got.content) === canon(want.content)) stats.htmlSame += 1;
      else if (keep) {
        fs.writeFileSync(path.join(keep, `${id}.html`), html);
        fs.writeFileSync(path.join(keep, `${id}.got`), canon(got.content));
        fs.writeFileSync(path.join(keep, `${id}.want`), canon(want.content));
      }
    }
    if (diff.length === 0) stats.exact += 1;
    else {
      for (const k of diff) (bad[k] ??= []).push(id);
      if (keep) fs.writeFileSync(path.join(keep, `${id}.html`), html);
    }
  }
}
fs.rmSync(tmp, { recursive: true, force: true });

const pct = (a, b) => (b ? (a / b) * 100 : 0);
const show = (a, b) => `${a}/${b} (${(Math.floor(pct(a, b) * 10 + 1e-7) / 10).toFixed(1)}%)`;
const failures = [];
const groups = rounds > 0 ? { baseline, mutation } : { baseline };
for (const [label, s] of Object.entries(groups)) {
  if (s.crashed) failures.push(`${label}: crashed=${s.crashed}`);
  if (s.compared === 0) failures.push(`${label}: nothing compared`);
  else if (pct(s.exact, s.compared) < minExact) failures.push(`${label}: exact ${show(s.exact, s.compared)} < --min-exact ${minExact}`);
}
if (mutation.distinctChanged < minChanged) failures.push(`distinct changed inputs ${mutation.distinctChanged} < --min-changed ${minChanged}`);

const require = createRequire(import.meta.url);
const dependency = (name) => {
  let dir = path.dirname(require.resolve(name));
  while (!fs.existsSync(path.join(dir, "package.json"))) dir = path.dirname(dir);
  return JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).version;
};
const binVersion = spawnSync(bin, ["--version"], { encoding: "utf8", timeout }).stdout?.trim() ?? "";
const report = {
  seed,
  pageSeed: "(seed * 1000003 + pageIndex * 1009 + round) >>> 0",
  rounds,
  shard: `${shard}/${shards}`,
  corpus: { pages: names.length, sha256: corpus.digest("hex") },
  versions: { bin: binVersion, node: process.version, readability: dependency("@mozilla/readability"), readabilitySource: JSON.parse(fs.readFileSync(new URL("package.json", import.meta.url), "utf8")).dependencies["@mozilla/readability"], jsdom: dependency("jsdom") },
  normalized: NORMALIZED,
  baseline,
  mutation,
  mismatches: bad,
  crashes: failed,
  failures,
};
if (opt["--out"]) fs.writeFileSync(opt["--out"], JSON.stringify(report, null, 2));
for (const [label, s] of Object.entries(groups)) {
  console.log(`${label.toUpperCase()}: attempts=${s.attempts} | compared=${s.compared} | refExceptions=${s.referenceExceptions} | refNull=${s.referenceNull} | crashed=${s.crashed} | exact=${show(s.exact, s.compared)} | sameHtml=${show(s.htmlSame, s.htmlCompared)}`);
}
console.log(`INPUTS: seed=${seed} rounds=${rounds} shard=${shard}/${shards} | noopEdits=${mutation.noopEdits} | duplicates=${mutation.duplicates} | distinctChanged=${mutation.distinctChanged}`);
console.log(`NORMALIZED: ${NORMALIZED.join("; ")}.`);
for (const [k, v] of Object.entries(bad)) console.log(`  ${k}: ${v.length} e.g. ${v.slice(0, 5).join(", ")}`);
for (const f of failures) console.log(`GATE FAIL: ${f}`);
process.exit(failures.length ? 1 : 0);
