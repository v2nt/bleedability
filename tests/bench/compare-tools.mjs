// Times bleedability and other extractors on the same pages with the same kind of output (article HTML).
//   node tests/bench/compare-tools.mjs --bin dist/bleedability.exe [--runs 7] [--slow-runs 3] [--pages DIR] [--out FILE.md] [--tools A,B] [--old BIN]
//   node tests/bench/compare-tools.mjs --wcxb dist/wcxb --bin dist/bleedability.exe [--old BIN] [--tools A,B] [--runs 7] [--limit N] [--out FILE.md]
// Setup: npm ci --prefix tests/bench/node; cargo build --release --locked --manifest-path tests/bench/rust/Cargo.toml --target-dir dist/bench-target
// Table 1: one process, all pages in one stream on stdin, every article to stdout.
// Table 2: one process, one input file and one output file per page. bleedability publishes each file in one step
// (a temporary file, then a rename); the others write in place, so a crash can leave them with half a file.
// --wcxb DIR: instead of the tables above, times the development pages of WCXB (DIR/dev.jsonl and DIR/dev.bin from
// tests/accuracy/fetch.mjs), one stream per page type, and counts the answers. It never opens the held-out pages and
// writes no page to disk. --limit N takes the first N pages of each type. --old BIN adds a second bleedability build.
// Every tool runs with its default threading; user and kernel CPU time are not separated from waiting.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const opt = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0) return fallback;
  const value = process.argv[i + 1];
  if (!value || value.startsWith("--")) throw new Error(`--${name} needs a value`);
  return value;
};
const exe = process.platform === "win32" ? ".exe" : "";
const bin = path.resolve(opt("bin", `dist/bleedability${exe}`));
const rust = path.resolve(opt("rust", `dist/bench-target/release/bench-tools${exe}`));
const pages = opt("pages", path.join(here, "../fixtures/test-pages"));
const runs = Number(opt("runs", 7));
const slowRuns = Number(opt("slow-runs", 3));
const wcxb = opt("wcxb");
const limit = Number(opt("limit", Number.MAX_SAFE_INTEGER));
if (![runs, limit].every((n) => Number.isSafeInteger(n) && n > 0)) throw new Error("--runs and --limit need positive integers");
if (!Number.isSafeInteger(slowRuns) || slowRuns < 0) throw new Error("--slow-runs needs a nonnegative integer");
if (wcxb && opt("pages")) throw new Error("choose either --wcxb or --pages");
if (!wcxb && opt("limit")) throw new Error("--limit requires --wcxb");

const work = fs.mkdtempSync(path.join(os.tmpdir(), "extract-bench-"));
process.on("exit", () => fs.rmSync(work, { recursive: true, force: true }));
const input = path.join(work, "in");
const output = path.join(work, "out");
fs.mkdirSync(input);
fs.mkdirSync(output);
for (const name of wcxb ? [] : fs.readdirSync(pages)) {
  const file = path.join(pages, name, "source.html");
  if (fs.existsSync(file)) fs.copyFileSync(file, path.join(input, `${name}.html`));
  else if (name.endsWith(".html")) fs.copyFileSync(path.join(pages, name), path.join(input, name));
}
const names = fs.readdirSync(input).sort();
const stream = path.join(work, "pages.stream");
let bytes = 0;
for (const name of names) {
  const page = fs.readFileSync(path.join(input, name));
  bytes += page.length;
  fs.appendFileSync(stream, Buffer.concat([Buffer.from(`${page.length} https://example.com/a/\n`), page]));
}

const node = path.join(here, "node/tools.mjs");
const own = (file, ...flags) => ({
  framed: true,
  stdout: [file, "--stream", ...flags, "--format", "html"],
  files: [file, "--dir", input, "--out", output, ...flags, "--format", "html", "--url", "https://example.com/a/"],
});
const tools = { bleedability: own(bin), "bleedability --compat": own(bin, "--compat") };
if (opt("old")) tools["bleedability (old)"] = own(path.resolve(opt("old")));
for (const name of ["dom_smoothie", "rs-trafilatura"]) tools[name] = { stdout: [rust, name, "stdout"], files: [rust, name, "files", input, output] };
for (const name of ["defuddle", "readability+linkedom", "readability+jsdom"]) tools[name] = { slow: true, stdout: [process.execPath, node, name, "stdout"], files: [process.execPath, node, name, "files", input, output] };

const chosen = opt("tools", wcxb ? "bleedability,dom_smoothie" : Object.keys(tools).join(",")).split(",");
if (opt("old") && !chosen.includes("bleedability (old)")) chosen.push("bleedability (old)");
for (const name of chosen) if (!Object.hasOwn(tools, name)) throw new Error(`no tool "${name}"; there are: ${Object.keys(tools).join(", ")}`);
if (new Set(chosen).size !== chosen.length) throw new Error("duplicate tool in --tools");
const median = (v) => (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2;

/** Pages, empty answers, errors and bytes of HTML in the output of one stream. */
function answers(name, r) {
  if (!tools[name].framed) {
    const found = /^pages (\d+) empty (\d+) failed (\d+)$/m.exec(r.stderr);
    if (!found) throw new Error(`${name} did not count its answers; build bench-tools again`);
    const [pages, empty, failed] = found.slice(1).map(Number);
    return { pages, empty, failed, bytes: r.stdout.length };
  }
  // Each answer is a line "ok BYTES" or "error BYTES", and then the HTML or the reason.
  const sum = { pages: 0, empty: 0, failed: 0, bytes: 0 };
  for (let at = 0; at < r.stdout.length; ) {
    const start = r.stdout.indexOf(10, at) + 1;
    const head = /^(ok|error) (\d+)\n$/.exec(r.stdout.toString("latin1", at, start));
    if (!head) throw new Error(`${name}: no answer line at byte ${at}`);
    const size = Number(head[2]);
    at = start + size;
    if (at > r.stdout.length) throw new Error(`${name}: the last answer is cut off`);
    sum.pages += 1;
    if (head[1] === "error") sum.failed += 1;
    else sum.bytes += size;
    if (head[1] === "ok" && size === 0) sum.empty += 1;
  }
  return sum;
}

function compareWcxb() {
  const types = {};
  for (const line of fs.readFileSync(path.join(wcxb, "dev.jsonl"), "utf8").split("\n")) {
    if (!line) continue;
    const { type, offset, length } = JSON.parse(line);
    const list = (types[type] ??= []);
    if (list.length < limit) list.push({ offset, length });
  }
  const cell = (v) => {
    const s = [...v].sort((a, b) => a - b);
    return `${median(s).toFixed(0)} (${s[0].toFixed(0)}–${s.at(-1).toFixed(0)})`;
  };
  const row = (first, cells) => `| ${[...first, ...cells].join(" | ")} |`;
  const head = [row(["Type", "Pages", "MB"], chosen), `|---|${"---:|".repeat(2 + chosen.length)}`];
  const [speed, counts] = [[...head], [...head]];
  const total = { pages: 0, bytes: 0, tools: chosen.map(() => ({ times: Array(runs).fill(0), empty: 0, failed: 0, bytes: 0 })) };
  // In the last row, each run is the sum of that run over all types.
  const add = (type, pages, bytes, results) => {
    const first = [type, pages, (bytes / 1e6).toFixed(1)];
    speed.push(row(first, results.map((t) => cell(t.times))));
    counts.push(row(first, results.map((t) => `${t.empty} / ${t.failed} / ${(t.bytes / 1e3).toFixed(0)}`)));
  };
  const pack = fs.openSync(path.join(wcxb, "dev.bin"));
  for (const [type, list] of Object.entries(types).sort(([a], [b]) => (a < b ? -1 : 1))) {
    let bytes = 0;
    const parts = list.flatMap(({ offset, length }) => {
      const page = Buffer.alloc(length);
      if (fs.readSync(pack, page, 0, length, offset) !== length) throw new Error("dev.bin is shorter than dev.jsonl says");
      bytes += length;
      // WCXB repacks the HTML as UTF-8, including pages with a stale meta charset.
      return [Buffer.from(`${length} https://example.com/a/ utf-8\n`), page];
    });
    const pagesIn = Buffer.concat(parts);
    const results = chosen.map(() => ({ times: [] }));
    // Run 0 warms up. The order of the tools turns around on every run.
    for (let run = 0; run <= runs; run++) {
      for (const i of run % 2 ? chosen.keys() : [...chosen.keys()].reverse()) {
        const name = chosen[i];
        const [file, ...args] = tools[name].stdout;
        const start = process.hrtime.bigint();
        const r = spawnSync(file, args, { input: pagesIn, maxBuffer: 2 ** 30 });
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        if (r.error || r.status !== 0) throw new Error(`${name}, ${type}: ${r.error?.message ?? `exit ${r.status}: ${r.stderr}`}`);
        const got = answers(name, r);
        if (got.pages !== list.length) throw new Error(`${name}, ${type}: ${got.pages} answers for ${list.length} pages`);
        if (run === 0) Object.assign(results[i], got);
        else results[i].times.push(ms);
        for (const key of Object.keys(got)) if (got[key] !== results[i][key]) throw new Error(`${name}, ${type}: ${key} changed between runs`);
      }
    }
    add(type, list.length, bytes, results);
    total.pages += list.length;
    total.bytes += bytes;
    total.tools.forEach((t, i) => {
      for (const key of ["empty", "failed", "bytes"]) t[key] += results[i][key];
      results[i].times.forEach((ms, run) => (t.times[run] += ms));
    });
    console.error(`${type}: done`);
  }
  fs.closeSync(pack);
  add("**all**", total.pages, total.bytes, total.tools);
  return [
    `WCXB development pages${opt("limit") ? `, only the first ${limit} of each type` : ""}; ${machine}`,
    "", `### Median ms (min–max) of ${runs} runs, one process and one stream per type`, "", ...speed,
    "", "### Empty answers / errors / KB of HTML written", "", ...counts,
  ];
}

function comparePages() {
  const times = {};
  const counts = { stdout: {}, files: {} };
  function fileAnswers(name, r) {
    const sizes = fs.readdirSync(output).map((file) => fs.statSync(path.join(output, file)).size);
    const failed = tools[name].framed ? 0 : answers(name, r).failed;
    return { pages: sizes.length, failed, empty: sizes.filter((s) => !s).length - failed, bytes: sizes.reduce((a, b) => a + b, 0) };
  }
  function once(name, mode, keep) {
    fs.rmSync(output, { recursive: true, force: true });
    fs.mkdirSync(output);
    const [file, ...args] = tools[name][mode];
    const stdin = mode === "stdout" ? fs.openSync(stream) : "ignore";
    const start = process.hrtime.bigint();
    const r = spawnSync(file, args, { stdio: [stdin, "pipe", "pipe"], maxBuffer: 2 ** 30 });
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    if (stdin !== "ignore") fs.closeSync(stdin);
    if (r.error || r.status !== 0) throw new Error(`${name} ${mode}: ${r.error?.message ?? `exit ${r.status}: ${r.stderr}`}`);
    const got = mode === "stdout" ? answers(name, r) : fileAnswers(name, r);
    if (got.pages !== names.length) throw new Error(`${name} ${mode}: ${got.pages} answers for ${names.length} pages`);
    const first = (counts[mode][name] ??= got);
    for (const key of Object.keys(got)) if (got[key] !== first[key]) throw new Error(`${name} ${mode}: ${key} changed between runs`);
    if (keep) ((times[mode] ??= {})[name] ??= []).push(ms);
  }
  // Interleaved, so a busy moment on the machine does not hit one tool only. Run 0 warms the disk cache.
  for (let run = 0; run <= runs; run++) {
    for (const mode of ["stdout", "files"]) {
      for (const name of chosen) if (!tools[name].slow || run <= slowRuns) once(name, mode, run > 0);
    }
  }

  const lines = [`${names.length} pages, ${(bytes / 1e6).toFixed(1)} MB; ${machine}`];
  for (const [mode, title] of [["stdout", "One process, one input stream, all output to stdout"], ["files", "One process, one input and one output file per page"]]) {
    lines.push("", `### ${title}`, "", "| Tool | Median ms | Min–max ms | Runs | Empty | Errors | HTML (KB) |", "|---|---:|---:|---:|---:|---:|---:|");
    const rows = Object.entries(times[mode]).map(([name, v]) => [name, v.sort((a, b) => a - b)]);
    for (const [name, v] of rows.sort((a, b) => median(a[1]) - median(b[1]))) {
      const { empty, failed, bytes } = counts[mode][name];
      lines.push(`| ${name} | ${median(v).toFixed(0)} | ${v[0].toFixed(0)}–${v.at(-1).toFixed(0)} | ${v.length} | ${empty} | ${failed} | ${(bytes / 1e3).toFixed(0)} |`);
    }
  }
  return lines;
}

function report(lines) {
  const text = `${lines.join("\n")}\n`;
  if (opt("out")) fs.writeFileSync(opt("out"), text);
  console.log(text);
}

const machine = `${os.cpus()[0].model.trim()}, ${os.platform()} ${os.release()}, Node ${process.version}`;
report(wcxb ? compareWcxb() : comparePages());
