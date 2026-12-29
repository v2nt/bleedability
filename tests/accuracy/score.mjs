// Scores extractors on WCXB with the benchmark's own word F1. See README.md in this directory.
// Usage: node tests/accuracy/score.mjs --bin dist/bleedability.exe [--split dev|test]
//          [--engines compat,default,dom_smoothie,rs-trafilatura,defuddle] [--save FILE.tsv]
//          [--dump DIR --ids 0001,0002] [--jobs 4] [--metric words|published]
// Only `dev` can list or dump single pages. `test` is held out: it prints totals and nothing else.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { open } from "../bench/stream.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "../..");
const args = process.argv.slice(2);
const flag = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const exe = process.platform === "win32" ? ".exe" : "";
const bin = path.resolve(flag("--bin", path.join(root, `dist/bleedability${exe}`)));
const rust = path.resolve(flag("--rust", path.join(root, `dist/acc-target/release/accuracy-extractors${exe}`)));
const data = path.resolve(flag("--data", path.join(root, "dist/wcxb")));
const split = flag("--split", "dev");
const engines = flag("--engines", "compat,default,dom_smoothie,rs-trafilatura,defuddle").split(",");
const jobs = Number(flag("--jobs", "4"));
const save = flag("--save", "");
const dump = flag("--dump", "");
const ids = flag("--ids", "");
if (!Number.isSafeInteger(jobs) || jobs < 1) throw new Error("--jobs must be a positive integer");
if (split !== "dev" && split !== "test") throw new Error("--split is dev or test");
if (split === "test" && (save || dump || ids)) throw new Error("the held-out split has no per-page output");
const TYPES = ["article", "documentation", "service", "forum", "collection", "listing", "product"];
const COMMANDS = {
  compat: [bin, ["--stream", "--compat", "--format", "text"]],
  default: [bin, ["--stream", "--format", "text"]],
  // Readability's own textContent, where neighbouring blocks run together into one word.
  "compat-raw": [bin, ["--stream", "--compat", "--format", "json"]],
  dom_smoothie: [rust, ["dom_smoothie"]],
  "dom_smoothie-raw": [rust, ["dom_smoothie-raw"]],
  "rs-trafilatura": [rust, ["rs-trafilatura"]],
  defuddle: [process.execPath, [path.join(here, "defuddle.mjs")]],
};

// evaluate.py of the benchmark: `\w+` on lower-cased text, bag overlap, mean of per-page values.
// Python's \w is a letter, a number or an underscore; combining marks are not included.
// The published figures were not made that way: they compare sets of words split at white space.
const metric = flag("--metric", "words");
if (metric !== "words" && metric !== "published") throw new Error("--metric is words or published");
const bag = (text) => {
  if (metric === "published") {
    const set = new Set(text.toLowerCase().split(/\s+/).filter(Boolean));
    return { m: new Map([...set].map((w) => [w, 1])), n: set.size };
  }
  const m = new Map();
  let n = 0;
  for (const [w] of text.toLowerCase().matchAll(/[\p{L}\p{N}_]+/gu)) {
    m.set(w, (m.get(w) || 0) + 1);
    n += 1;
  }
  return { m, n };
};
const score = (text, truth) => {
  const p = bag(text);
  if (!truth.n) return p.n ? [0, 0, 0] : [1, 1, 1];
  if (!p.n) return [0, 0, 0];
  let same = 0;
  for (const [w, c] of p.m) same += Math.min(c, truth.m.get(w) || 0);
  return same ? [(2 * same) / (p.n + truth.n), same / p.n, same / truth.n] : [0, 0, 0];
};

const rows = fs.readFileSync(path.join(data, `${split}.jsonl`), "utf8");
const pages = rows.split("\n").map((l) => JSON.parse(l));
const chosen = ids ? pages.filter((p) => ids.split(",").includes(p.id)) : pages;
for (const p of chosen) p.truth = bag(p.text);
const packPath = path.join(data, `${split}.bin`);
const pack = fs.openSync(packPath, "r");
const useCache = !dump && !ids;
// A changed page, annotation or scorer invalidates every engine's scores for this split.
const inputs = createHash("sha256").update(fs.readFileSync(fileURLToPath(import.meta.url))).update(rows);
if (useCache) for await (const chunk of fs.createReadStream(packPath)) inputs.update(chunk);
const fingerprint = inputs.digest();
const packSize = fs.fstatSync(pack).size;
if (chosen.some((p) => p.offset + p.length > packSize)) throw new Error(`truncated ${packPath}`);
const html = (p) => {
  const b = Buffer.alloc(p.length);
  fs.readSync(pack, b, 0, p.length, p.offset);
  return b;
};
const LIMIT = 60_000;
const failures = {};
const measure = async (engine) => {
  const [command, argv] = COMMANDS[engine];
  const file = engine === "defuddle" ? path.join(here, "package-lock.json") : command;
  const hash = createHash("sha256").update(fingerprint).update(fs.readFileSync(file)).update(argv.join(" ").replace(here, ""));
  if (engine === "defuddle") hash.update(fs.readFileSync(argv[0]));
  const key = hash.digest("hex").slice(0, 16);
  const cache = path.join(data, `scores-${split}-${metric}-${engine}-${key}.json`);
  if (useCache && fs.existsSync(cache)) {
    const { scores, failed } = JSON.parse(fs.readFileSync(cache, "utf8"));
    failures[engine] = failed;
    return scores;
  }
  const out = new Array(chosen.length);
  let next = 0;
  let failed = 0;
  const worker = async () => {
    const start = () => (command === bin ? open(bin, argv.slice(1)) : openOther(command, argv));
    let s = start();
    while (next < chosen.length) {
      const i = next++;
      const p = chosen[i];
      let text = "";
      let timer;
      const late = new Promise((_, no) => (timer = setTimeout(() => no(new Error("too slow")), LIMIT)));
      try {
        text = await Promise.race([s.extract(html(p), /^\S+$/.test(p.url || "") ? p.url : "https://example.com/", command === bin ? "utf-8" : ""), late]);
        if (engine === "compat-raw") text = JSON.parse(text).textContent;
      } catch (e) {
        failed += 1;
        if (/too slow|ended with/.test(e.message)) {
          s.kill?.();
          s = start();
        }
      }
      clearTimeout(timer);
      if (dump) {
        fs.mkdirSync(dump, { recursive: true });
        fs.writeFileSync(path.join(dump, `${p.id}.${engine}.txt`), text);
      }
      out[i] = score(text, p.truth);
    }
    s.close();
  };
  await Promise.all(Array.from({ length: jobs }, worker));
  failures[engine] = failed;
  if (useCache) fs.writeFileSync(cache, JSON.stringify({ scores: out, failed }));
  return out;
};
// stream.mjs starts its command with --stream; the other runners take their own arguments.
function openOther(command, argv) {
  const child = spawn(command, argv, { stdio: ["pipe", "pipe", "inherit"] });
  let held = [];
  let size = 0;
  let waiting = null;
  const take = () => {
    if (!waiting || size === 0) return;
    const all = Buffer.concat(held);
    held = [all];
    const line = all.indexOf(10);
    if (line < 0) return;
    const [word, n] = all.toString("latin1", 0, line).split(" ");
    if (all.length < line + 1 + Number(n)) return;
    const { yes, no } = waiting;
    waiting = null;
    held = [];
    size = 0;
    const text = all.toString("utf8", line + 1, line + 1 + Number(n));
    if (word === "ok") yes(text);
    else no(new Error(text));
  };
  child.stdout.on("data", (d) => {
    held.push(d);
    size += d.length;
    take();
  });
  child.stdin.on("error", () => {});
  child.on("exit", (code) => waiting?.no(new Error(`ended with ${code}`)));
  return {
    extract: (body, url) =>
      new Promise((yes, no) => {
        waiting = { yes, no };
        child.stdin.write(`${body.length} ${url}\n`);
        child.stdin.write(body);
      }),
    close: () => child.stdin.end(),
    kill: () => child.kill(),
  };
}

const t0 = performance.now();
const got = {};
for (const e of engines) got[e] = await measure(e);
if (dump) for (const p of chosen) {
  fs.writeFileSync(path.join(dump, `${p.id}.truth.txt`), p.text);
  fs.writeFileSync(path.join(dump, `${p.id}.html`), html(p));
}
const mean = (rows, k) => (rows.length ? rows.reduce((a, r) => a + r[k], 0) / rows.length : 0);
const f = (x) => x.toFixed(4);
const line = (label, keep) => {
  const n = chosen.filter(keep).length;
  if (n) console.log(`| ${label} | ${n} | ${engines.map((e) => f(mean(got[e].filter((_, i) => keep(chosen[i])), 0))).join(" | ")} |`);
};
console.log(`WCXB ${split}, F1 (${metric}), mean over pages\n`);
console.log(`| Page type | Pages | ${engines.join(" | ")} |\n|---|---:|${engines.map(() => "---:|").join("")}`);
line("all", () => true);
for (const t of TYPES) line(t, (p) => p.type === t);
if (split === "test") {
  const host = (p) => (/^https?:\/\/(?:www\.)?([^/:]+)/i.exec(p.url || "")?.[1] ?? p.id).toLowerCase();
  const seen = new Set(fs.readFileSync(path.join(data, "dev.jsonl"), "utf8").split("\n").map((l) => host(JSON.parse(l))));
  line("hosts not in dev", (p) => !seen.has(host(p)));
}
console.log(`| precision | | ${engines.map((e) => f(mean(got[e], 1))).join(" | ")} |`);
console.log(`| recall | | ${engines.map((e) => f(mean(got[e], 2))).join(" | ")} |`);
if (got.compat && got.default) {
  const d = got.default.map((r, i) => r[0] - got.compat[i][0]);
  // Percentile bootstrap over pages with a fixed seed.
  let seed = 1;
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const boots = Array.from({ length: 2000 }, () => d.reduce((a) => a + d[Math.floor(rand() * d.length)], 0) / d.length).sort((a, b) => a - b);
  const m = d.reduce((a, b) => a + b, 0) / d.length;
  console.log(`\ndefault - compat: ${m.toFixed(4)} (95% ${boots[50].toFixed(4)} to ${boots[1949].toFixed(4)}), better on ${d.filter((x) => x > 0.001).length}, worse on ${d.filter((x) => x < -0.001).length}`);
}
for (const [e, n] of Object.entries(failures)) if (n) console.log(`${e}: ${n} ${n === 1 ? "page failed and counts" : "pages failed and count"} as empty`);
if (save) fs.writeFileSync(save, [["id", "type", ...engines, "url"], ...chosen.map((p, i) => [p.id, p.type, ...engines.map((e) => got[e][i].map((x) => x.toFixed(3)).join("/")), p.url])].map((r) => r.join("\t")).join("\n"));
console.log(`${((performance.now() - t0) / 1000).toFixed(0)} s, ${jobs} jobs, ${os.cpus()[0].model.trim()}`);
