// Times bleedability and other extractors on the same pages with the same kind of output (article HTML).
//   node tests/bench/compare-tools.mjs --bin dist/bleedability.exe [--runs 7] [--slow-runs 3] [--pages DIR] [--out FILE.md]
// Setup: npm ci --prefix tests/bench/node; cargo build --release --locked --manifest-path tests/bench/rust/Cargo.toml --target-dir dist/bench-target
// Table 1: one process, all pages in one stream on stdin, every article to stdout.
// Table 2: one process, one input file and one output file per page. bleedability replaces files atomically unless --no-clobber is given; the others write in place.
// Every tool runs with its default threading; user and kernel CPU time are not separated from waiting.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const opt = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : process.argv[i + 1];
};
const exe = process.platform === "win32" ? ".exe" : "";
const bin = path.resolve(opt("bin", `dist/bleedability${exe}`));
const rust = path.resolve(opt("rust", `dist/bench-target/release/bench-tools${exe}`));
const pages = opt("pages", path.join(here, "../fixtures/test-pages"));
const runs = Number(opt("runs", 7));
const slowRuns = Number(opt("slow-runs", 3));

const work = fs.mkdtempSync(path.join(os.tmpdir(), "extract-bench-"));
const input = path.join(work, "in");
const output = path.join(work, "out");
fs.mkdirSync(input);
fs.mkdirSync(output);
for (const name of fs.readdirSync(pages)) {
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
const tools = {
  bleedability: { stdout: [bin, "--stream", "--format", "html"], files: [bin, "--dir", input, "--out", output, "--format", "html", "--url", "https://example.com/a/"] },
  "bleedability --compat": { stdout: [bin, "--stream", "--compat", "--format", "html"], files: [bin, "--dir", input, "--out", output, "--compat", "--format", "html", "--url", "https://example.com/a/"] },
};
// Writes each new file in place, as the other tools do, instead of through a sibling file and a rename.
tools["bleedability --no-clobber"] = { files: [...tools.bleedability.files, "--no-clobber"] };
for (const name of ["dom_smoothie", "rs-trafilatura"]) tools[name] = { stdout: [rust, name, "stdout"], files: [rust, name, "files", input, output] };
for (const name of ["defuddle", "readability+linkedom", "readability+jsdom"]) tools[name] = { slow: true, stdout: [process.execPath, node, name, "stdout"], files: [process.execPath, node, name, "files", input, output] };

const times = {};
const notes = {};
function once(name, mode, keep) {
  fs.rmSync(output, { recursive: true, force: true });
  fs.mkdirSync(output);
  const [file, ...args] = tools[name][mode];
  const stdin = mode === "stdout" ? fs.openSync(stream) : "ignore";
  const start = process.hrtime.bigint();
  const r = spawnSync(file, args, { stdio: [stdin, "pipe", "pipe"], maxBuffer: 2 ** 30 });
  const ms = Number(process.hrtime.bigint() - start) / 1e6;
  if (stdin !== "ignore") fs.closeSync(stdin);
  const written = fs.readdirSync(output).length;
  if (r.status !== 0 || (mode === "files" ? written !== names.length : r.stdout.length === 0)) throw new Error(`${name} ${mode}: exit ${r.status}, ${written} files: ${r.stderr}`);
  const failed = /failed (\d+)/.exec(r.stderr);
  if (failed) notes[name] = `${failed[1]} pages threw an error`;
  if (keep) ((times[mode] ??= {})[name] ??= []).push(ms);
}
// Interleaved, so a busy moment on the machine does not hit one tool only. Run 0 warms the disk cache.
for (let run = 0; run <= runs; run++) {
  for (const mode of ["stdout", "files"]) {
    for (const name of Object.keys(tools)) if (tools[name][mode] && (!tools[name].slow || run <= slowRuns)) once(name, mode, run > 0);
  }
}
fs.rmSync(work, { recursive: true, force: true });

const lines = [`${names.length} pages, ${(bytes / 1e6).toFixed(1)} MB; ${os.cpus()[0].model.trim()}, ${os.platform()} ${os.release()}, Node ${process.version}`];
for (const [mode, title] of [["stdout", "One process, one input stream, all output to stdout"], ["files", "One process, one input and one output file per page"]]) {
  lines.push("", `### ${title}`, "", "| Tool | Median ms | Min–max ms | Runs |", "|---|---:|---:|---:|");
  const rows = Object.entries(times[mode]).map(([name, v]) => [name, v.sort((a, b) => a - b)]);
  const median = (v) => (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2;
  for (const [name, v] of rows.sort((a, b) => median(a[1]) - median(b[1]))) {
    lines.push(`| ${name}${notes[name] ? ` (${notes[name]})` : ""} | ${median(v).toFixed(0)} | ${v[0].toFixed(0)}–${v.at(-1).toFixed(0)} | ${v.length} |`);
  }
}
const text = `${lines.join("\n")}\n`;
if (opt("out")) fs.writeFileSync(opt("out"), text);
console.log(text);
