#!/usr/bin/env node
// Runs the built binary on real files: exit codes, overwrite protection, limits, flags, and --check on the 130 fixtures.
import { spawnSync } from "node:child_process";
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
const failures = [];
const check = (name, ok, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name} ${String(detail).slice(0, 200)}`);
};

try {
  put("a.html", page());
  check("extracts", run("a.html").status === 0);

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
console.log(`${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
