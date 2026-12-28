import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

// Differential comparator: bleedability CLI vs saved @mozilla/readability oracle JSON.
// Usage:
//   node compare.mjs --bin <path/to/bleedability.exe> --fixtures <fixturesDir> --oracle <oracleDir> [--min-f1 0.85] [--out report.json]
const args = process.argv.slice(2);
function flag(name, fallback) {
  const i = args.indexOf(name);
  return i !== -1 ? args[i + 1] : fallback;
}

const bin = flag("--bin", "");
const fixturesDir = flag("--fixtures", "");
const oracleDir = flag("--oracle", "");
const minF1 = Number(flag("--min-f1", "0"));
const outPath = flag("--out", "");

if (!bin || !fixturesDir || !oracleDir) {
  console.error("Usage: node compare.mjs --bin <exe> --fixtures <dir> --oracle <dir> [--min-f1 0.85] [--out report.json]");
  process.exit(2);
}

function tokenize(s) {
  if (!s) return [];
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

// Bag-of-words multiset F1 (handles minor whitespace/markdown differences fairly).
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

function normMeta(s) {
  return (s ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}

const cases = [];
const entries = fs.readdirSync(fixturesDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
for (const e of entries) {
  if (!e.isDirectory()) continue;
  const srcPath = path.join(fixturesDir, e.name, "source.html");
  const oraclePath = path.join(oracleDir, `${e.name}.json`);
  if (!fs.existsSync(srcPath) || !fs.existsSync(oraclePath)) continue;

  const urlPath = path.join(fixturesDir, e.name, "url.txt");
  const url = fs.existsSync(urlPath) ? fs.readFileSync(urlPath, "utf8").trim() : "https://example.com/";
  const oracle = JSON.parse(fs.readFileSync(oraclePath, "utf8"));

  const t0 = performance.now();
  const proc = spawnSync(bin, [srcPath, "--format", "json", "--url", url], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const elapsedMs = performance.now() - t0;

  if (proc.status !== 0) {
    cases.push({ name: e.name, ok: false, error: `exit ${proc.status}: ${(proc.stderr || "").trim().slice(0, 200)}`, f1: 0, elapsedMs });
    continue;
  }

  let got;
  try {
    got = JSON.parse(proc.stdout);
  } catch (err) {
    cases.push({ name: e.name, ok: false, error: `invalid JSON: ${err.message}`, f1: 0, elapsedMs });
    continue;
  }

  const scores = tokenF1(got.textContent ?? "", oracle.textContent ?? "");
  const titleMatch = normMeta(got.title) === normMeta(oracle.title);
  const bylineMatch = !oracle.byline || normMeta(got.byline) === normMeta(oracle.byline);
  const siteMatch = !oracle.siteName || normMeta(got.siteName) === normMeta(oracle.siteName);
  cases.push({
    name: e.name,
    ok: true,
    f1: Number(scores.f1.toFixed(4)),
    precision: Number(scores.precision.toFixed(4)),
    recall: Number(scores.recall.toFixed(4)),
    titleMatch,
    bylineMatch,
    siteMatch,
    oracleLen: (oracle.textContent ?? "").length,
    gotLen: (got.textContent ?? "").length,
    elapsedMs: Number(elapsedMs.toFixed(2)),
  });
}

const n = cases.length;
const f1s = cases.map((c) => c.f1).sort((a, b) => a - b);
const meanF1 = n ? f1s.reduce((a, b) => a + b, 0) / n : 0;
const medianF1 = n ? f1s[Math.floor(n / 2)] : 0;
const titlePct = n ? (cases.filter((c) => c.titleMatch).length / n) * 100 : 0;
const bylinePct = n ? (cases.filter((c) => c.bylineMatch).length / n) * 100 : 0;
const sitePct = n ? (cases.filter((c) => c.siteMatch).length / n) * 100 : 0;
const crashed = cases.filter((c) => !c.ok).length;

const summary = {
  total: n,
  crashed,
  meanF1: Number(meanF1.toFixed(4)),
  medianF1: Number(medianF1.toFixed(4)),
  titleMatchPct: Number(titlePct.toFixed(1)),
  bylineMatchPct: Number(bylinePct.toFixed(1)),
  siteNameMatchPct: Number(sitePct.toFixed(1)),
  worst10: [...cases].sort((a, b) => a.f1 - b.f1).slice(0, 10),
  cases,
};

console.log(`CORPUS: ${n} pages | crashed=${crashed} | meanF1=${summary.meanF1} | medianF1=${summary.medianF1} | title=${summary.titleMatchPct}% | byline=${summary.bylineMatchPct}% | site=${summary.siteNameMatchPct}%`);
if (summary.worst10.length) {
  console.log("WORST 10:");
  for (const w of summary.worst10) {
    console.log(`  ${w.name}: f1=${w.f1} p=${w.precision ?? 0} r=${w.recall ?? 0} title=${w.titleMatch ?? false} ${w.error ?? ""}`);
  }
}
if (outPath) {
  fs.writeFileSync(outPath, JSON.stringify(summary, null, 2));
}
if (crashed > 0 || (minF1 > 0 && meanF1 < minF1)) {
  process.exit(1);
}
