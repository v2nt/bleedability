import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { JSDOM, VirtualConsole } from "jsdom";
import { sanitized } from "./sanitize.mjs";

// Differential comparator: bleedability CLI vs saved @mozilla/readability oracle JSON.
// The fixture directories and the snapshots must match one to one.
// A crash, a timeout or an article-presence mismatch always fails; every other gate is a flag.
const USAGE = `Usage: node compare.mjs --bin <exe> --fixtures <dir> --oracle <dir> [--out report.json] [--timeout ms] [--mode compat|default]
  [--min-f1 mean] [--min-median f1] [--min-title pct] [--min-dom pct] [--exact-text]`;
const die = (m) => {
  console.error(`${m}\n${USAGE}`);
  process.exit(2);
};
const VALUE_FLAGS = ["--bin", "--fixtures", "--oracle", "--out", "--timeout", "--min-f1", "--min-median", "--min-title", "--min-dom", "--mode"];
const opt = {};
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === "--exact-text") opt[args[i]] = true;
  else if (VALUE_FLAGS.includes(args[i]) && i + 1 < args.length) opt[args[i]] = args[++i];
  else die(`unknown or incomplete argument: ${args[i]}`);
}
const num = (name, fallback) => {
  if (!(name in opt)) return fallback;
  const v = Number(opt[name]);
  if (opt[name] === "" || !Number.isFinite(v) || v < 0) die(`${name} needs a non-negative number`);
  return v;
};
const fixturesDir = opt["--fixtures"];
const oracleDir = opt["--oracle"];
if (!opt["--bin"] || !fixturesDir || !oracleDir) die("--bin, --fixtures and --oracle are required");
const bin = path.resolve(opt["--bin"]);
// The snapshots are what Readability returns, which only --compat reproduces.
const mode = opt["--mode"] === "default" ? [] : ["--compat"];
const timeout = num("--timeout", 20000);
const minF1 = num("--min-f1", 0);
const minMedian = num("--min-median", 0);
const minTitle = num("--min-title", 0);
const minDom = num("--min-dom", 0);
const exactText = opt["--exact-text"] === true;

function tokenize(s) {
  return (s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(/\s+/).filter(Boolean);
}

// Bag-of-words multiset F1. Ignores order, case, punctuation and markup.
function tokenF1(predStr, refStr) {
  const p = tokenize(predStr);
  const r = tokenize(refStr);
  if (p.length === 0 && r.length === 0) return { precision: 1, recall: 1, f1: 1 };
  if (p.length === 0 || r.length === 0) return { precision: 0, recall: 0, f1: 0 };
  const refCounts = new Map();
  for (const t of r) refCounts.set(t, (refCounts.get(t) ?? 0) + 1);
  let overlap = 0;
  for (const t of p) {
    const c = refCounts.get(t) ?? 0;
    if (c > 0) {
      overlap += 1;
      refCounts.set(t, c - 1);
    }
  }
  const precision = overlap / p.length;
  const recall = overlap / r.length;
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return { precision, recall, f1 };
}

const normMeta = (s) => (s ?? "").replace(/\s+/g, " ").trim().toLowerCase();

// Element names, nesting and the attributes that carry meaning. Text, comments and every
// other attribute are left out. Iterative, so deep trees cannot overflow.
const DOM_ATTRS = ["href", "src", "srcset", "alt", "title", "colspan", "rowspan", "lang", "dir"];
const fragment = (html) => {
  const dom = new JSDOM("<!doctype html><body>", { virtualConsole: new VirtualConsole() });
  const t = dom.window.document.createElement("template");
  t.innerHTML = html ?? "";
  return t.content;
};
function domShape(html, reference) {
  const out = [];
  const root = fragment(html);
  // The CLI removes unsafe elements and attributes by design; remove the same from the reference only.
  if (reference) sanitized(root);
  const stack = [[root, 0]];
  while (stack.length) {
    const [node, depth] = stack.pop();
    if (node.nodeType === 1) {
      const attrs = DOM_ATTRS.filter((a) => node.hasAttribute(a)).map((a) => [a, node.getAttribute(a)]);
      out.push(`${depth} ${node.localName} ${JSON.stringify(attrs)}`);
    }
    const kids = (node.localName === "template" ? node.content : node).children;
    for (let i = kids.length - 1; i >= 0; i -= 1) stack.push([kids[i], depth + 1]);
  }
  return out.join("\n");
}

// Where the fixtures' own expectations differ from the pinned oracle. Tracking only, never a gate:
// these are discrepancies between Readability versions or configurations, not port regressions.
function fixtureDisagreement(name, oracle) {
  const fields = {};
  const metaPath = path.join(fixturesDir, name, "expected-metadata.json");
  if (fs.existsSync(metaPath)) {
    const expected = JSON.parse(fs.readFileSync(metaPath, "utf8"));
    for (const k of ["title", "byline", "siteName", "publishedTime", "excerpt", "lang", "dir"]) {
      if (k in expected && normMeta(expected[k]) !== normMeta(oracle[k])) fields[k] = { expected: expected[k], oracle: oracle[k] };
    }
  }
  const htmlPath = path.join(fixturesDir, name, "expected.html");
  if (fs.existsSync(htmlPath)) {
    const want = fragment(fs.readFileSync(htmlPath, "utf8")).textContent.replace(/\s+/g, "");
    const have = (oracle.textContent ?? "").replace(/\s+/g, "");
    if (want !== have) fields.textContent = { expectedNonSpaceLength: want.length, oracleNonSpaceLength: have.length };
  }
  return Object.keys(fields).length ? { name, fields } : null;
}

const isDir = (p) => fs.existsSync(p) && fs.statSync(p).isDirectory();
if (!isDir(fixturesDir) || !isDir(oracleDir)) die("--fixtures and --oracle must be directories");
const fixtureNames = fs.readdirSync(fixturesDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
const snapshotNames = fs.readdirSync(oracleDir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();
const manifest = {
  fixtures: fixtureNames.length,
  snapshots: snapshotNames.length,
  missingSnapshot: fixtureNames.filter((n) => !snapshotNames.includes(n)),
  missingSource: fixtureNames.filter((n) => !fs.existsSync(path.join(fixturesDir, n, "source.html"))),
  missingFixture: snapshotNames.filter((n) => !fixtureNames.includes(n)),
};

const cases = [];
const fixtureDisagreements = [];
for (const name of fixtureNames) {
  if (manifest.missingSnapshot.includes(name) || manifest.missingSource.includes(name)) continue;
  const srcPath = path.join(fixturesDir, name, "source.html");
  const urlPath = path.join(fixturesDir, name, "url.txt");
  const url = fs.existsSync(urlPath) ? fs.readFileSync(urlPath, "utf8").trim() : "https://example.com/";
  const oracle = JSON.parse(fs.readFileSync(path.join(oracleDir, `${name}.json`), "utf8"));
  const disagreement = fixtureDisagreement(name, oracle);
  if (disagreement) fixtureDisagreements.push(disagreement);

  const t0 = performance.now();
  const proc = spawnSync(bin, [srcPath, ...mode, "--format", "json", "--url", url], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout, killSignal: "SIGKILL" });
  const elapsedMs = Number((performance.now() - t0).toFixed(2));

  let got;
  let error = "";
  if (proc.error?.code === "ETIMEDOUT") error = `timeout after ${timeout} ms`;
  else if (proc.error || proc.status !== 0) error = `exit ${proc.status}: ${String(proc.error?.message ?? proc.stderr).trim().slice(0, 200)}`;
  else {
    try {
      got = JSON.parse(proc.stdout);
      if (typeof got?.ok !== "boolean") error = "invalid JSON: no boolean ok field";
    } catch (err) {
      error = `invalid JSON: ${err.message}`;
    }
  }
  if (error) {
    cases.push({ name, ok: false, error, referenceNull: oracle.ok === false, f1: 0, precision: 0, recall: 0, presenceMatch: false, textExact: false, domMatch: false, titleMatch: false, bylineRef: !!oracle.byline, bylineMatch: false, siteRef: !!oracle.siteName, siteMatch: false, elapsedMs });
    continue;
  }

  const scores = tokenF1(got.textContent, oracle.textContent);
  cases.push({
    name,
    ok: true,
    f1: scores.f1,
    precision: scores.precision,
    recall: scores.recall,
    referenceNull: oracle.ok === false,
    presenceMatch: got.ok === oracle.ok,
    textExact: (got.textContent ?? "") === (oracle.textContent ?? ""),
    domMatch: domShape(got.content, false) === domShape(oracle.content, true),
    titleMatch: normMeta(got.title) === normMeta(oracle.title),
    bylineRef: !!oracle.byline,
    bylineMatch: normMeta(got.byline) === normMeta(oracle.byline),
    siteRef: !!oracle.siteName,
    siteMatch: normMeta(got.siteName) === normMeta(oracle.siteName),
    oracleLen: (oracle.textContent ?? "").length,
    gotLen: (got.textContent ?? "").length,
    elapsedMs,
  });
}

const n = cases.length;
const count = (pred) => cases.filter(pred).length;
const pct = (a, b) => (b ? (a / b) * 100 : 0);
// Rounded down for display only, so a near miss never prints as a pass. Gates use unrounded values.
const show = (v, digits) => Math.floor(v * 10 ** digits + 1e-7) / 10 ** digits;
const f1s = cases.map((c) => c.f1).sort((a, b) => a - b);
const meanF1 = n ? f1s.reduce((a, b) => a + b, 0) / n : 0;
const medianF1 = n ? (f1s[Math.floor((n - 1) / 2)] + f1s[Math.floor(n / 2)]) / 2 : 0;
const titlePct = pct(count((c) => c.titleMatch), n);
const domPct = pct(count((c) => c.domMatch), n);
const present = (ref, match) => ({ matched: count((c) => c[ref] && c[match]), total: count((c) => c[ref]) });
const absent = (ref, match) => ({ matched: count((c) => !c[ref] && c[match]), total: count((c) => !c[ref]) });
const byline = { referencePresent: present("bylineRef", "bylineMatch"), referenceAbsent: absent("bylineRef", "bylineMatch") };
const siteName = { referencePresent: present("siteRef", "siteMatch"), referenceAbsent: absent("siteRef", "siteMatch") };
const bylinePct = pct(byline.referencePresent.matched, byline.referencePresent.total);
const sitePct = pct(siteName.referencePresent.matched, siteName.referencePresent.total);
const crashed = count((c) => !c.ok);
const presenceMismatch = count((c) => c.ok && !c.presenceMatch);
const textExact = count((c) => c.textExact);

const failures = [];
for (const k of ["missingSnapshot", "missingSource", "missingFixture"]) {
  if (manifest[k].length) failures.push(`manifest ${k}: ${manifest[k].slice(0, 5).join(", ")} (${manifest[k].length})`);
}
if (n === 0) failures.push("no pages compared");
if (crashed) failures.push(`crashed=${crashed}`);
if (presenceMismatch) failures.push(`article presence differs on ${presenceMismatch} pages: ${cases.filter((c) => c.ok && !c.presenceMatch).slice(0, 5).map((c) => c.name).join(", ")}`);
if (meanF1 < minF1) failures.push(`meanF1 ${show(meanF1, 6)} < --min-f1 ${minF1}`);
if (medianF1 < minMedian) failures.push(`medianF1 ${show(medianF1, 6)} < --min-median ${minMedian}`);
if (titlePct < minTitle) failures.push(`title ${show(titlePct, 2)}% < --min-title ${minTitle}`);
if (domPct < minDom) failures.push(`dom ${show(domPct, 2)}% < --min-dom ${minDom}`);
if (exactText && textExact !== n) failures.push(`--exact-text: ${n - textExact} pages differ: ${cases.filter((c) => !c.textExact).slice(0, 5).map((c) => c.name).join(", ")}`);

const binVersion = spawnSync(bin, ["--version"], { encoding: "utf8", timeout }).stdout?.trim() ?? "";
const require = createRequire(import.meta.url);
const dependency = (name) => {
  let dir = path.dirname(require.resolve(name));
  while (!fs.existsSync(path.join(dir, "package.json"))) dir = path.dirname(dir);
  return JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).version;
};
const summary = {
  total: n,
  crashed,
  meanF1,
  medianF1,
  titleMatchPct: titlePct,
  bylineMatchPct: bylinePct,
  siteNameMatchPct: sitePct,
  byline,
  siteName,
  presenceMismatch,
  referenceNullArticles: count((c) => c.referenceNull),
  textExact: { matched: textExact, total: n },
  domStructure: { matched: count((c) => c.domMatch), total: n, attributes: DOM_ATTRS, referenceSanitized: true },
  manifest,
  versions: { bin: binVersion, node: process.version, readability: dependency("@mozilla/readability"), readabilitySource: JSON.parse(fs.readFileSync(new URL("package.json", import.meta.url), "utf8")).dependencies["@mozilla/readability"], jsdom: dependency("jsdom") },
  failures,
  fixtureDisagreements,
  worst10: [...cases].sort((a, b) => a.f1 - b.f1).slice(0, 10),
  cases,
};

const ratio = (r) => `${r.matched}/${r.total}`;
console.log(`CORPUS: ${n} pages | crashed=${crashed} | meanF1=${show(meanF1, 4)} | medianF1=${show(medianF1, 4)} | title=${show(titlePct, 1)}% | byline=${show(bylinePct, 1)}% | site=${show(sitePct, 1)}%`);
console.log(`EXACT TEXT: ${textExact}/${n} | DOM STRUCTURE: ${count((c) => c.domMatch)}/${n} (${show(domPct, 1)}%) | presence mismatches=${presenceMismatch}`);
console.log(`METADATA (reference present / absent): byline ${ratio(byline.referencePresent)} / ${ratio(byline.referenceAbsent)} | site ${ratio(siteName.referencePresent)} / ${ratio(siteName.referenceAbsent)}`);
console.log(`NORMALIZED: F1 ignores order, case, punctuation and markup; title/byline/site ignore case and whitespace runs; DOM structure compares tags, nesting and ${DOM_ATTRS.join("/")} only, after the CLI's safety removals (sanitize.mjs) are applied to the reference. Exact text is byte-for-byte.`);
console.log(`FIXTURE EXPECTATIONS differing from the oracle (tracked, not gated): ${fixtureDisagreements.length} pages`);
const worst = summary.worst10.filter((w) => w.f1 < 1 || !w.ok || !w.textExact);
if (worst.length) {
  console.log("WORST:");
  for (const w of worst) console.log(`  ${w.name}: f1=${show(w.f1, 4)} p=${show(w.precision, 4)} r=${show(w.recall, 4)} title=${w.titleMatch} ${w.error ?? ""}`);
}
if (opt["--out"]) fs.writeFileSync(opt["--out"], JSON.stringify(summary, null, 2));
for (const f of failures) console.log(`GATE FAIL: ${f}`);
process.exit(failures.length ? 1 : 0);
