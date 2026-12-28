#!/usr/bin/env node
// Runs the built binary on real files: exit codes, overwrite protection, limits, flags, and --check on the 130 fixtures.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const at = process.argv.indexOf("--bin");
if (at < 0 || !process.argv[at + 1]) {
  console.error("Usage: node cli.mjs --bin <exe>");
  process.exit(2);
}
const bin = path.resolve(process.argv[at + 1]);
const fixtures = path.resolve(import.meta.dirname, "../fixtures/test-pages");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bleedability-cli-"));
const words = "This sentence is long enough, with commas, to be scored as part of the article. ".repeat(8);
const page = (extra = "", head = "") =>
  `<html><head><title>A page about words</title>${head}</head><body><article><p>${words}</p><p>${words}</p>${extra}</article></body></html>`;
const run = (...args) => spawnSync(bin, args, { cwd: tmp, encoding: "utf8", timeout: 60000 });
const put = (rel, data) => {
  const file = path.join(tmp, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
  return rel;
};
const read = rel => fs.readFileSync(path.join(tmp, rel), "utf8");
let passed = 0;
let skipped = 0;
const failures = [];
const at_tmp = rel => path.join(tmp, rel);
const exists = rel => fs.existsSync(at_tmp(rel));
// Symbolic links need privileges on Windows; cases that cannot be set up are counted, not passed.
const link = (target, rel, type) => {
  try {
    fs.symlinkSync(target, at_tmp(rel), type);
    return true;
  } catch (error) {
    if (process.platform !== "win32" || error.code !== "EPERM") throw error;
    return false;
  }
};
const skip = (name, why) => {
  skipped += 1;
  console.log(`SKIP ${name}: ${why}`);
};
// Runs with stdout or stderr closed by its reader before the tool writes.
const closed = (stream, ...args) => new Promise(done => {
  const child = spawn(bin, args, { cwd: tmp, timeout: 60000 });
  child[stream].destroy();
  child[stream === "stdout" ? "stderr" : "stdout"].resume();
  child.on("close", (status, signal) => done({ status, signal }));
});
const check = (name, ok, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name} ${String(detail).slice(0, 200)}`);
};

try {
  put("a.html", page());
  check("extracts", run("a.html").status === 0);
  {
    const html = fs.readFileSync(path.join(tmp, "a.html"));
    const alone = run("a.html", "--url", "https://example.com/").stdout;
    const pdf = Buffer.from("%PDF-1.7\n");
    const input = Buffer.concat([`${html.length} https://example.com/\n`, html, `${pdf.length}\n`, pdf, `${html.length} https://example.com/ utf-8\n`, html].map((x) => Buffer.from(x)));
    const r = spawnSync(bin, ["--stream"], { input, timeout: 60000 });
    const good = `ok ${Buffer.byteLength(alone)}\n${alone}`;
    const out = r.stdout.toString();
    check("--stream answers like single runs", r.status === 0 && out.startsWith(good + "error ") && out.endsWith(good) && out.includes("request 2 is"), out.slice(0, 300));
    check("--stream reports a cut request", spawnSync(bin, ["--stream"], { input: "9\nabc", timeout: 60000 }).status === 1);
  }

  put("in/a.html", page());
  const deep = `in/${"d/".repeat(65)}archived.html`;
  put(deep, page());
  let r = run("--dir", "in", "--out", "out1", "--manifest", deep);
  check("manifest keeps a page below the depth limit", r.status === 2 && read(deep) === page(), r.stderr);
  r = run("--dir", "in", "--out", "out2", "--manifest", "in/a.html");
  check("manifest keeps an input page", r.status === 2 && read("in/a.html") === page(), r.stderr);
  r = run("--dir", "in", "--out", "out3", "--manifest", "out3/a.md");
  check("manifest is not an output", r.status === 2 && !fs.existsSync(path.join(tmp, "out3/a.md")), r.stderr);
  r = run("--dir", "in", "--out", "out4", "--manifest", "run.json");
  check("manifest is JSON", JSON.parse(read("run.json")) !== null && fs.existsSync(path.join(tmp, "out4/a.md")), r.stderr);

  put("clash/x.html", page());
  put("clash/x.htm", page());
  r = run("--dir", "clash", "--out", "out5");
  check("two pages with one output fail", r.status !== 0 && !fs.existsSync(path.join(tmp, "out5/x.md")), r.stderr);

  r = run("a.html", "--max-elements", "1");
  check("--max-elements", r.status === 1 && r.stderr.includes("--max-elements 1"), r.stderr);

  for (const [name, bytes] of Object.entries({ pdf: "%PDF-1.7\n", zip: "PK\x03\x04", gzip: "\x1f\x8b\x08", png: "\x89PNG\r\n\x1a\n" })) {
    put(`${name}.html`, Buffer.concat([Buffer.from(bytes, "latin1"), Buffer.alloc(64)]));
    check(`rejects ${name}`, run(`${name}.html`).status === 1);
  }

  const styled = put("class.html", page(`<p class="keep drop">${words}</p>`));
  check("classes are dropped", !run(styled, "--format", "html").stdout.includes("keep"));
  const kept = run(styled, "--format", "html", "--keep-class", "keep").stdout;
  check("--keep-class", kept.includes('class="keep"'), kept);
  check("--keep-classes", run(styled, "--format", "html", "--keep-classes").stdout.includes('class="keep drop"'));

  const ld = JSON.stringify({ "@context": "https://schema.org", "@type": "Article", headline: "From the data", author: { name: "Data Author" } });
  put("ld.html", page("", `<script type="application/ld+json">${ld}</script><meta property="og:image" content="https://example.com/i.png">`));
  const json = (...a) => JSON.parse(run("ld.html", "--format", "json", ...a).stdout);
  check("JSON-LD byline", json().byline === "Data Author");
  check("--no-json-ld", json("--no-json-ld").byline !== "Data Author");
  check("image", json().image === "https://example.com/i.png");

  put("short.html", "<p>Short.</p>");
  check("--check true", run("a.html", "--check").stdout.trim() === "true");
  r = run("short.html", "--check");
  check("--check false exits 1", r.status === 1 && r.stdout.trim() === "false", r.stderr);
  check("--check-min-score", run("a.html", "--check", "--check-min-score", "100000").stdout.trim() === "false");
  check("--check with --dir is a usage error", run("--check", "--dir", "in", "--out", "o").status === 2);

  // --check refuses the same documents extraction does, and says why.
  put("long.html", `<article><p>${words}</p>${"<p>short</p>".repeat(20)}</article>`);
  for (const [flag, value] of [["--max-elements", "1"], ["--max-nodes", "15"], ["--max-nodes", "1"]]) {
    r = run("long.html", "--check", flag, value);
    check(`--check ${flag} ${value}`, r.status === 1 && r.stdout === "" && r.stderr.includes(`${flag} ${value}`), r.stdout + r.stderr);
  }
  r = run("long.html", "--check", "--max-elements", "1000");
  check("--check within the limits", r.status === 0 && r.stdout.trim() === "true", r.stderr);

  put("big.html", `<article>${`<p>${words}</p>`.repeat(2000)}</article>`);
  for (const [stream, want, args] of [
    ["stdout", 0, ["big.html"]],
    ["stdout", 0, ["big.html", "--format", "text"]],
    ["stdout", 0, ["--help"]],
    ["stdout", 0, ["--version"]],
    ["stderr", 2, ["--bogus"]],
    ["stderr", 1, ["missing.html"]],
  ]) {
    r = await closed(stream, ...args);
    check(`closed ${stream}: ${args.join(" ")}`, r.status === want && !r.signal, `status ${r.status} signal ${r.signal}`);
  }

  put("ln/real.html", page());
  if (link("real.html", "ln/in.html", "file")) {
    for (const [input, output] of [["ln/in.html", "ln/real.html"], ["ln/real.html", "ln/in.html"]]) {
      r = run(input, "--out", output);
      check(`--out ${output} is input ${input}`, r.status === 2 && read("ln/real.html") === page(), r.stderr);
    }
  } else skip("--out through a link", "cannot create symbolic links");

  put("tree/in/a.html", page());
  put("tree/in/b.htm", page());
  if (link("in", "tree/alias", "dir")) {
    r = run("--dir", "tree/alias", "--out", "tree/o1");
    check("--dir is a link", r.status === 0 && exists("tree/o1/a.md") && exists("tree/o1/b.md"), r.stderr);
    for (const [dir, out] of [["tree/in", "tree/alias"], ["tree/alias", "tree/in"]]) {
      for (const format of ["html", "md"]) {
        r = run("--dir", dir, "--out", out, "--format", format);
        check(`--dir ${dir} --out ${out} ${format}`, r.status === 2 && fs.readdirSync(at_tmp("tree/in")).length === 2, r.stderr);
      }
    }
    r = run("--dir", "tree/in", "--out", "tree/o2", "--manifest", "tree/alias/a.html");
    check("--manifest is an input through a link", r.status === 2 && read("tree/in/a.html") === page(), r.stderr);
    fs.mkdirSync(at_tmp("tree/o3"));
    link("o3", "tree/o3alias", "dir");
    r = run("--dir", "tree/in", "--out", "tree/o3", "--manifest", "tree/o3alias/a.md");
    check("--manifest is an output through a link", r.status === 2 && !exists("tree/o3/a.md"), r.stderr);
  } else skip("linked directories", "cannot create symbolic links");

  put("links/in/a.html", page());
  put("links/ext/page.txt", page());
  put("links/ext/sub/c.html", page());
  if (link("../ext/page.txt", "links/in/linked.html", "file")) {
    link("../ext/sub", "links/in/linkdir", "dir");
    link("nowhere.html", "links/in/broken.html", "file");
    link("self.html", "links/in/self.html", "file");
    link(".", "links/in/loop", "dir");
    link("pong", "links/in/ping.html", "file");
    link("ping.html", "links/in/pong", "file");
    r = run("--dir", "links/in", "--out", "links/out", "--manifest", "links/run.json");
    const report = exists("links/run.json") ? JSON.parse(read("links/run.json")) : { written: [], failed: [], skipped: [] };
    const names = report.skipped.map(s => path.basename(s.path)).sort().join();
    check("linked page is converted", exists("links/out/linked.md") && read("links/out/linked.md") === read("links/out/a.md"), r.stderr);
    check("linked directories and broken links to pages are skipped", r.status === 1 && names === "broken.html,linkdir,loop,ping.html,self.html" && report.skipped.filter(s => s.reason === "broken symbolic link").length === 3 && report.written.length === 2 && report.failed.length === 0 && r.stderr.includes("symbolic link"), r.status + " " + names + r.stderr);
    check("linked directory is not entered", !exists("links/out/linkdir"));

    put("own/in/a.html", page());
    fs.mkdirSync(at_tmp("own/in/out"));
    link("out", "own/in/alias", "dir");
    r = run("--dir", "own/in", "--out", "own/in/out");
    check("link to the output directory is not reported", r.status === 0, r.stderr);
  } else skip("links inside --dir", "cannot create symbolic links");

  // Whether two spellings are one file is up to the file system, so ask it.
  for (const [label, first, second] of [["sharp s", "stra\u00dfe", "STRASSE"], ["normalisation", "caf\u00e9", "cafe\u0301"], ["final sigma", "\u03c3", "\u03c2"]]) {
    const base = `merge/${label.replace(" ", "-")}`;
    put(`${base}/probe/${first}`, "");
    const merged = exists(`${base}/probe/${second}`);
    put(`${base}/in/${first}.html`, page("<p>first</p>"));
    put(`${base}/in/${second}.htm`, page("<p>second</p>"));
    r = run("--dir", `${base}/in`, "--out", `${base}/out`, "--manifest", `${base}/run.json`);
    const report = JSON.parse(read(`${base}/run.json`));
    const files = fs.readdirSync(at_tmp(`${base}/out`));
    if (merged) {
      const kept = report.written.length === 1 ? fs.readFileSync(path.resolve(tmp, report.written[0]), "utf8") : "";
      const lost = report.failed.length === 1 ? path.basename(report.failed[0].path) : "";
      const want = lost === `${second}.htm` ? "first" : "second";
      check(`merged names, ${label}`, r.status === 1 && files.length === 1 && lost !== "" && kept.includes(want), r.status + r.stderr);
    } else {
      check(`distinct names, ${label}`, r.status === 0 && files.length === 2 && report.written.length === 2, r.status + r.stderr);
    }
  }

  if (process.platform === "win32") {
    skip("FIFO and device outputs", "not available on Windows");
  } else {
    put("special/in/a.html", page());
    fs.mkdirSync(at_tmp("special/out"));
    const made = spawnSync("mkfifo", ["special/pipe", "special/out/a.md"], { cwd: tmp });
    check("mkfifo", made.status === 0, made.stderr);
    const fifo = rel => fs.lstatSync(at_tmp(rel)).isFIFO();
    const refused = (...args) => {
      r = run(...args);
      check(`refuses ${args.join(" ")}`, r.status === 1 && r.stderr.includes("FIFO or device"), r.status + r.stderr);
    };
    refused("a.html", "--out", "special/pipe");
    refused("a.html", "--out", "special/pipe", "--no-clobber");
    refused("a.html", "--out", "/dev/null");
    refused("--dir", "special/in", "--out", "special/out");
    refused("--dir", "special/in", "--out", "special/out2", "--manifest", "special/pipe");
    check("FIFOs are kept", fifo("special/pipe") && fifo("special/out/a.md"));
    fs.symlinkSync("pipe", at_tmp("special/link"));
    refused("a.html", "--out", "special/link");
  }

  for (const id of fs.readdirSync(fixtures)) {
    const dir = path.join(fixtures, id);
    const want = JSON.parse(fs.readFileSync(path.join(dir, "expected-metadata.json"), "utf8")).readerable;
    const got = run(path.join(dir, "source.html"), "--check").stdout.trim();
    check(`--check ${id}`, got === String(want), got);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
for (const f of failures) console.error(`FAIL ${f}`);
console.log(`${passed} passed, ${failures.length} failed, ${skipped} skipped`);
process.exit(failures.length ? 1 : 0);
