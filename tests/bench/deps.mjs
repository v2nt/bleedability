// Times the JavaScript reference tools with two sets of their dependencies on the same machine, to tell a
// change in a library from a change in the machine (issue #9).
//   node tests/bench/deps.mjs --bin dist/bleedability [--before de1caff] [--after HEAD] [--runs 7] [--out FILE.md]
// Each set is tests/bench/node/package.json and package-lock.json as committed at that revision, installed with
// `npm ci --ignore-scripts` in a new temporary folder, with this checkout's tools.mjs and phases.mjs beside it, so
// only the libraries differ. Every sample is a new process. Round 0 warms up and is reported apart; after it the
// two sets take turns, and the one that goes first changes every round. bleedability runs in every round as a
// control for the load of the machine. Changes are the ratio of the medians, after / before, with a 95% bootstrap
// interval over the runs.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const opt = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0) return fallback;
  const value = process.argv[i + 1];
  if (!value || value.startsWith("--")) throw new Error(`--${name} needs a value`);
  return value;
};
const exe = process.platform === "win32" ? ".exe" : "";
const bin = path.resolve(opt("bin", `dist/bleedability${exe}`));
const runs = Number(opt("runs", 7));
if (!Number.isSafeInteger(runs) || runs < 2) throw new Error("--runs needs a whole number of at least 2");
const revs = { before: opt("before", "de1caff"), after: opt("after", "HEAD") };
const out = opt("out");

const work = fs.mkdtempSync(path.join(os.tmpdir(), "bench-deps-"));
process.on("exit", () => fs.rmSync(work, { recursive: true, force: true }));
const git = (...args) => execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", maxBuffer: 1 << 26 });

// The two sets.
const sets = {};
for (const [name, rev] of Object.entries(revs)) {
  const dir = path.join(work, name);
  fs.mkdirSync(dir);
  for (const file of ["package.json", "package-lock.json"]) fs.writeFileSync(path.join(dir, file), git("show", `${rev}:tests/bench/node/${file}`));
  for (const file of ["tools.mjs", "phases.mjs"]) fs.copyFileSync(path.join(here, "node", file), path.join(dir, file));
  const npm = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund"], { cwd: dir, encoding: "utf8", shell: process.platform === "win32" });
  if (npm.status !== 0) throw new Error(`npm ci for ${name} (${rev}): ${npm.stderr}`);
  const version = (pkg) => {
    const file = path.join(dir, "node_modules", pkg, "package.json");
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).version : "-";
  };
  const commit = git("rev-parse", "--short", rev).trim();
  sets[name] = { dir, rev, commit, versions: Object.fromEntries(["jsdom", "parse5", "linkedom", "htmlparser2", "defuddle"].map((p) => [p, version(p)])) };
  console.error(`${name}: ${rev} (${commit}) ${JSON.stringify(sets[name].versions)}`);
}

// The pages: the 130 Mozilla fixtures, one stream and one file each.
const fixtures = path.join(repo, "tests/fixtures/test-pages");
const files = [];
const parts = [];
for (const name of fs.readdirSync(fixtures).sort()) {
  const file = path.join(fixtures, name, "source.html");
  if (!fs.existsSync(file)) continue;
  files.push(file);
  const page = fs.readFileSync(file);
  parts.push(Buffer.from(`${page.length} https://example.com/a/\n`), page);
}
const stream = Buffer.concat(parts);
const single = path.join(fixtures, "wikipedia/source.html");

const run = (file, args, input) => {
  const t0 = process.hrtime.bigint();
  const r = spawnSync(file, args, { input, maxBuffer: 1 << 30 });
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  if (r.error || r.status !== 0) throw new Error(`${file} ${args.slice(0, 2).join(" ")}: ${r.error?.message ?? `exit ${r.status}: ${r.stderr}`}`);
  return { ms, stdout: r.stdout, stderr: String(r.stderr) };
};
// tools.mjs ends with "pages N empty N failed N"; phases.mjs prints JSON with its own times.
// bleedability frames each answer as "ok BYTES" or "error BYTES" and then the HTML or the reason.
const counted = (r) => {
  const m = /pages (\d+) empty (\d+) failed (\d+)/.exec(r.stderr);
  if (m) return { pages: +m[1], empty: +m[2], failed: +m[3], bytes: r.stdout.length };
  const sum = { pages: 0, empty: 0, failed: 0, bytes: 0 };
  for (let at = 0; at < r.stdout.length; ) {
    const start = r.stdout.indexOf(10, at) + 1;
    const head = /^(ok|error) (\d+)\n$/.exec(r.stdout.toString("latin1", at, start));
    if (!head) throw new Error(`no answer line at byte ${at}`);
    at = start + Number(head[2]);
    sum.pages += 1;
    if (head[1] === "error") sum.failed += 1;
    else if (head[2] === "0") sum.empty += 1;
    else sum.bytes += Number(head[2]);
  }
  return sum;
};
const node = (set, script, ...args) => [process.execPath, [path.join(sets[set].dir, script), ...args]];
const workloads = [
  { name: "Readability + jsdom, fresh 244 KB page, text", per: true, cmd: (s) => node(s, "phases.mjs", "jsdom", single), phases: true },
  { name: "Readability + jsdom, 130 pages in one HTML stream", per: true, cmd: (s) => node(s, "tools.mjs", "readability+jsdom", "stdout"), input: stream },
  { name: "Readability + linkedom, same stream", per: true, cmd: (s) => node(s, "tools.mjs", "readability+linkedom", "stdout"), input: stream },
  { name: "Defuddle + linkedom, same stream", per: true, cmd: (s) => node(s, "tools.mjs", "defuddle", "stdout"), input: stream },
  { name: "Readability + jsdom, 130 pages, phases", per: true, cmd: (s) => node(s, "phases.mjs", "jsdom", ...files), phases: true },
  { name: "Readability + linkedom, 130 pages, phases", per: true, cmd: (s) => node(s, "phases.mjs", "linkedom", ...files), phases: true },
  { name: "bleedability, same stream (control)", cmd: () => [bin, ["--stream", "--format", "html"]], input: stream },
];

const samples = workloads.map(() => ({ before: [], after: [], control: [], first: {}, counts: {} }));
for (let round = 0; round <= runs; round++) {
  const order = round % 2 ? ["after", "before"] : ["before", "after"];
  workloads.forEach((w, i) => {
    for (const set of w.per ? order : ["control"]) {
      const [file, args] = w.cmd(set);
      const r = run(file, args, w.input);
      const sample = { ms: r.ms };
      let count = w.phases ? {} : counted(r);
      if (w.phases) {
        const j = JSON.parse(r.stdout.toString());
        Object.assign(sample, { import: j.import, parse: j.parse, extract: j.extract, serialize: j.serialize, rss: j.maxRSS });
        count = { pages: j.pages, empty: j.empty, failed: j.failed, bytes: j.html };
      }
      const s = samples[i];
      if (round === 0) {
        s.first[set] = sample;
        s.counts[set] = count;
      } else {
        s[set].push(sample);
        for (const k of Object.keys(count)) if (count[k] !== s.counts[set][k]) throw new Error(`${w.name}, ${set}: ${k} changed between runs`);
      }
    }
  });
  console.error(`round ${round} of ${runs} done`);
}

// Statistics. The bootstrap is seeded, so the same samples give the same interval.
const median = (v) => {
  const s = [...v].sort((a, b) => a - b);
  return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2;
};
let seed = 1;
const rnd = (n) => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed % n;
};
const interval = (a, b) => {
  const ratios = [];
  for (let i = 0; i < 2000; i++) ratios.push(median(b.map(() => b[rnd(b.length)])) / median(a.map(() => a[rnd(a.length)])));
  ratios.sort((x, y) => x - y);
  return [ratios[49], ratios[1949]];
};
const pct = (r) => `${r >= 1 ? "+" : ""}${((r - 1) * 100).toFixed(1)}%`;
const cell = (v) => `${median(v).toFixed(0)} (${Math.min(...v).toFixed(0)}–${Math.max(...v).toFixed(0)})`;

const lines = [];
const v = (set) => Object.entries(sets[set].versions).map(([p, x]) => `${p} ${x}`).join(", ");
lines.push(
  `Node ${process.version} on ${os.type()} ${os.release()} ${os.arch()}, ${os.cpus()[0]?.model ?? "unknown CPU"}, ${os.cpus().length} logical CPUs, ${Math.round(os.totalmem() / 2 ** 30)} GiB RAM.`,
  `Before: ${sets.before.rev} (${sets.before.commit}), ${v("before")}.`,
  `After: ${sets.after.rev} (${sets.after.commit}), ${v("after")}.`,
  `${runs} runs of each after one warm-up round, every run a new process. Times are wall-clock ms, median (min–max).`,
  "",
  "| Workload | Before | After | Change | 95% interval | Warm-up before / after |",
  "|---|---:|---:|---:|---:|---:|",
);
workloads.forEach((w, i) => {
  const s = samples[i];
  if (!w.per) {
    const c = s.control.map((x) => x.ms);
    lines.push(`| ${w.name} | ${cell(c)} | | | | ${s.first.control.ms.toFixed(0)} |`);
    return;
  }
  const [a, b] = [s.before.map((x) => x.ms), s.after.map((x) => x.ms)];
  const [lo, hi] = interval(a, b);
  lines.push(`| ${w.name} | ${cell(a)} | ${cell(b)} | ${pct(median(b) / median(a))} | ${pct(lo)} to ${pct(hi)} | ${s.first.before.ms.toFixed(0)} / ${s.first.after.ms.toFixed(0)} |`);
});
lines.push("", "Phases inside the process, median ms; peak memory is the median of the process maximum.", "", "| Workload | Set | Import | Parse | Extract | Serialize | Peak MiB |", "|---|---|---:|---:|---:|---:|---:|");
workloads.forEach((w, i) => {
  if (!w.phases) return;
  for (const set of ["before", "after"]) {
    const s = samples[i][set];
    const m = (k) => median(s.map((x) => x[k])).toFixed(0);
    lines.push(`| ${w.name.replace(/, phases$/, "")} | ${set} | ${m("import")} | ${m("parse")} | ${m("extract")} | ${m("serialize")} | ${(median(s.map((x) => x.rss)) / 1024).toFixed(0)} |`);
  }
});
lines.push("", "Answers: pages / empty / failed / bytes of HTML written. They must not differ between runs of one set.", "", "| Workload | Before | After |", "|---|---|---|");
workloads.forEach((w, i) => {
  const c = samples[i].counts;
  const f = (x) => (x ? `${x.pages} / ${x.empty} / ${x.failed} / ${x.bytes}` : "-");
  lines.push(`| ${w.name} | ${f(c.before ?? c.control)} | ${w.per ? f(c.after) : ""} |`);
});
const text = lines.join("\n") + "\n";
if (out) fs.writeFileSync(out, text);
process.stdout.write(text);
