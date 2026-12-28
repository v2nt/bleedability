// Benchmarks bleedability against @mozilla/readability + jsdom. Needs `npm ci` in tests/oracle.
// Both sides get the same files and base URL and produce plain text only.
// Usage: node tests/bench/bench.mjs --bin <exe> [--page wikipedia] [--runs 30] [--corpus-runs 5] [--out results.md]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { extract } from "./node-extract.mjs";
import { open } from "./stream.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const exeName = process.platform === "win32" ? "bleedability.exe" : "bleedability";
let bin = path.resolve(flag("--bin", path.join(here, "../../dist", exeName)));
if (!fs.existsSync(bin) && fs.existsSync(`${bin}.exe`)) bin += ".exe";
const page = flag("--page", "wikipedia");
const runs = Number(flag("--runs", "30"));
const corpusRuns = Number(flag("--corpus-runs", "5"));
const out = path.resolve(flag("--out", path.join(here, "results.md")));
if (!(runs >= 1) || !(corpusRuns >= 1)) throw new Error("--runs and --corpus-runs need a positive number");
const URL_BASE = "https://example.com/";
const nodeScript = path.join(here, "node-extract.mjs");
const fixtures = path.join(here, "../fixtures/test-pages");

const run = (exe, argv, options = {}) => {
  const p = spawnSync(exe, argv, { cwd: work, maxBuffer: 1 << 27, ...options });
  if (p.error || p.status !== 0) throw new Error(`${exe} ${argv.join(" ")}: ${p.error?.message ?? `exit ${p.status} ${p.stderr}`}`);
  return p;
};
const time = (fn) => {
  const t0 = performance.now();
  fn();
  return performance.now() - t0;
};
const stats = (samples) => {
  const s = [...samples].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)];
  const median = (s[Math.floor((s.length - 1) / 2)] + s[Math.floor(s.length / 2)]) / 2;
  return [s.length, s[0], median, q(0.95), s[s.length - 1]].map((v, i) => (i ? v.toFixed(2) : v));
};
// The first run is reported apart from the warm runs. The OS file cache is not flushed.
const coldWarm = (fn, n) => {
  const first = time(fn);
  for (let i = 0; i < 2; i += 1) fn();
  return { first, warm: Array.from({ length: n }, () => time(fn)) };
};
const lines = [];
const table = (title, rows) => {
  lines.push("", `## ${title}`, "", "| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |", "|:---|---:|---:|---:|---:|---:|---:|");
  for (const [label, r] of rows) lines.push(`| ${label} | ${r.first === undefined ? "-" : r.first.toFixed(2)} | ${stats(r.warm).join(" | ")} |`);
};

// Peak resident memory in KiB of one run, measured the same way for both sides.
const peak = (exe, argv) => {
  if (process.platform === "linux") return Number(run("/usr/bin/time", ["-f", "%M", "-o", "rss", exe, ...argv]) && fs.readFileSync(path.join(work, "rss"), "utf8").trim());
  if (process.platform === "darwin") return Math.round(Number(String(run("/usr/bin/time", ["-l", exe, ...argv]).stderr).match(/(\d+)\s+maximum resident/)[1]) / 1024);
  if (process.platform !== "win32") return "n/a";
  const env = { ...process.env, BENCH_EXE: exe, BENCH_ARGS: argv.map((a) => `"${a}"`).join(" "), BENCH_OUT: path.join(work, "peak.out") };
  return Number(String(run("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(here, "peak.ps1")], { env }).stdout).trim());
};

// A synthetic article of about `bytes` bytes.
const article = (bytes) => {
  const head = "<!DOCTYPE html><html><head><title>Small article</title></head><body><article><h1>Small article</h1>";
  const tail = "</article></body></html>";
  const sentence = "The quick brown fox, having read the news, jumps over the lazy dog. ";
  let body = "";
  while (head.length + body.length + tail.length < bytes) {
    const room = bytes - head.length - body.length - tail.length - 7;
    body += `<p>${sentence.repeat(4).slice(0, Math.max(1, Math.min(room, sentence.length * 4)))}</p>`;
  }
  return head + body + tail;
};

const work = fs.mkdtempSync(path.join(os.tmpdir(), "bleedability-bench-"));
try {
  const corpus = path.join(work, "corpus");
  fs.mkdirSync(corpus);
  for (const e of fs.readdirSync(fixtures, { withFileTypes: true })) {
    if (e.isDirectory()) fs.copyFileSync(path.join(fixtures, e.name, "source.html"), path.join(corpus, `${e.name}.html`));
  }
  const exe = path.join(work, path.basename(bin));
  fs.copyFileSync(bin, exe);
  fs.chmodSync(exe, 0o755);
  const native = (file) => [file, "--format", "text", "--url", URL_BASE];
  const node = (file) => [nodeScript, file, "--url", URL_BASE];

  const single = path.join(corpus, `${page}.html`);
  const size = fs.statSync(single).size;
  table(`One page, fresh process each run (${page}, ${size} bytes)`, [
    ["bleedability", coldWarm(() => run(exe, native(single)), runs)],
    ["node", coldWarm(() => run(process.execPath, node(single)), runs)],
  ]);

  const small = [];
  for (const target of [756, 15 * 1024]) {
    const html = article(target);
    const file = path.join(work, `small-${target}.html`);
    fs.writeFileSync(file, html);
    const label = `${Buffer.byteLength(html)} bytes`;
    // Native is started the way a Node application would: one process per article, HTML on stdin.
    small.push([`${label}, bleedability, fresh process`, coldWarm(() => run(exe, ["--format", "text", "--url", URL_BASE], { input: html }), runs)]);
    small.push([`${label}, node, fresh process`, coldWarm(() => run(process.execPath, node(file)), runs)]);
    for (let i = 0; i < 200; i += 1) extract(html, URL_BASE);
    small.push([`${label}, node, warm in-process`, { warm: Array.from({ length: runs * 5 }, () => time(() => extract(html, URL_BASE))) }]);
  }
  const stream = open(exe, ["--format", "text"]);
  for (const target of [756, 15 * 1024]) {
    const html = article(target);
    const warm = [];
    for (let i = 0; i < 200 + runs * 5; i += 1) {
      const t0 = performance.now();
      const text = await stream.extract(html, URL_BASE);
      if (i >= 200) warm.push(performance.now() - t0);
      if (i === 0 && text !== String(run(exe, ["--format", "text", "--url", URL_BASE], { input: html }).stdout)) throw new Error("--stream answered differently");
    }
    small.push([`${Buffer.byteLength(html)} bytes, bleedability, warm --stream`, { warm }]);
  }
  await stream.close();
  table("Small articles", small);

  const count = fs.readdirSync(corpus).length;
  // A new output folder for every run: replacing files takes a slower path than creating them.
  let batches = 0;
  const output = () => path.join(work, `out-${(batches += 1)}`);
  const nativeBatch = () => ["--dir", corpus, "--out", output(), "--format", "text", "--url", URL_BASE];
  const nodeBatch = () => [nodeScript, "--dir", corpus, "--out", output(), "--url", URL_BASE];
  table(`Batch of ${count} pages, one process`, [
    ["bleedability", coldWarm(() => run(exe, nativeBatch()), corpusRuns)],
    ["node", coldWarm(() => run(process.execPath, nodeBatch()), corpusRuns)],
  ]);

  lines.push("", "## Peak resident memory", "", "| Case | bleedability KiB | node KiB |", "|:---|---:|---:|");
  lines.push(`| One page (${page}) | ${peak(exe, native(single))} | ${peak(process.execPath, node(single))} |`);
  lines.push(`| Batch of ${count} pages | ${peak(exe, nativeBatch())} | ${peak(process.execPath, nodeBatch())} |`);

  const header = [
    "# Benchmark results",
    "",
    `- Date: ${new Date().toISOString().slice(0, 10)}`,
    `- OS: ${os.type()} ${os.release()} ${os.arch()}`,
    `- CPU: ${os.cpus()[0]?.model.trim() ?? "unknown"}, ${Math.round(os.totalmem() / 2 ** 30)} GiB RAM`,
    `- Versions: ${String(run(exe, ["--version"]).stdout).trim()}, node ${process.version}`,
    `- Binary size: ${fs.statSync(bin).size} bytes`,
    "- Work: both sides read the same files with the same base URL and emit plain text only.",
    '- "First run" is the first invocation in this session (OS file cache not flushed); the other columns are later runs. "Warm in-process" reuses a loaded, JIT-warmed Node process.',
  ];
  fs.writeFileSync(out, `${[...header, ...lines].join("\n")}\n`);
  console.log(`wrote ${out}`);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
