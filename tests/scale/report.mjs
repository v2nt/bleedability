// node tests/scale/report.mjs --out RUN_DIR [--sig TEXT] [--samples 3] [--last 2000] [--before OLDER_RUN_DIR]
// Groups the findings of a run. With --sig: samples of the groups whose name starts with TEXT.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const out = arg("--out"), sig = arg("--sig"), samples = +arg("--samples", 3), last = +arg("--last", 2000);
const groups = new Map(), oracle = new Map(), sizes = new Map();
let pages = 0, top = 0;
// Why a page was not run. Only the manifest knows that the virus scanner removed a page: `corpus.py scan` writes the threat there.
const unread = new Map(), threats = new Map();
for await (const l of readline.createInterface({ input: fs.createReadStream(path.join(out, "results.jsonl")) })) {
  const r = JSON.parse(l);
  if (r.excluded) { unread.set(r.id, r.excluded); continue; }
  pages++; top = Math.max(top, +r.id);
  sizes.set(r.sizeClass, (sizes.get(r.sizeClass) ?? 0) + 1);
  if (r.oracle) oracle.set(r.oracle, (oracle.get(r.oracle) ?? 0) + 1);
  for (const [name, detail] of new Map(r.f)) {
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push({ id: +r.id, page: r, detail });
  }
}
const { corpus } = JSON.parse(fs.readFileSync(path.join(out, "run.json"), "utf8")), manifest = path.join(corpus, "manifest.jsonl");
const known = fs.existsSync(manifest);
if (known) for await (const l of readline.createInterface({ input: fs.createReadStream(manifest) })) {
  const r = JSON.parse(l);
  if (!r.excluded) continue;
  unread.delete(r.id);
  if (r.excluded === "missing") unread.set(r.id, "ENOENT"); else threats.set(r.id, r.excluded);
}
const missing = [...unread.values()].filter((x) => x === "ENOENT").length;
const older = new Map(), before = arg("--before");
if (before) for await (const l of readline.createInterface({ input: fs.createReadStream(path.join(before, "results.jsonl")) })) {
  const r = JSON.parse(l);
  for (const name of new Set(r.f.map((x) => x[0]))) { if (!older.has(name)) older.set(name, new Set()); older.get(name).add(+r.id); }
}
const sorted = [...groups].sort((a, b) => b[1].length - a[1].length);
if (sig) {
  for (const [name, list] of sorted) if (name.startsWith(sig)) {
    console.log(`${name}: ${list.length}`);
    const step = Math.max(1, Math.floor(list.length / samples));
    for (const { page, detail } of list.filter((_, i) => i % step === 0).slice(0, samples)) console.log(`  ${page.id} ${page.sizeClass} ${page.lang} ${page.url.slice(0, 90)}\n     ${detail}`);
  }
} else {
  console.log(`${pages} pages run; not run: ${known ? threats.size : "unknown number (no manifest)"} removed by the virus scanner, ${missing} missing files, ${unread.size - missing} unreadable for another reason`);
  for (const name of [...new Set(threats.values())].sort()) console.log(`  ${[...threats.values()].filter((x) => x === name).length} ${name}`);
  console.log("sizes:", Object.fromEntries(sizes), "\ncompared with Readability:", Object.fromEntries([...oracle].sort((a, b) => b[1] - a[1])));
  console.log(`pages  in the last ${last}${before ? "  before  new pages  pages gone" : ""}  group`);
  if (before) for (const name of older.keys()) if (!groups.has(name)) sorted.push([name, []]);
  for (const [name, list] of sorted) {
    const old = older.get(name) ?? new Set(), now = new Set(list.map((x) => x.id));
    const change = before ? ` ${String(old.size).padStart(7)} ${String([...now].filter((x) => !old.has(x)).length).padStart(6)} ${String([...old].filter((x) => !now.has(x)).length).padStart(6)}` : "";
    const late = list.filter((x) => x.id > top - last).length;
    console.log(`${String(list.length).padStart(5)} ${String(late).padStart(6)}${change}${late && late === list.length ? " only there" : ""}  ${name}`);
  }
}
