// Windows peak working set and committed memory on generated pages. The largest cases can use over 1 GiB.
// node tests/bench/dense.mjs dist/bleedability.exe [previous.exe]
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const bins = process.argv.slice(2).map((b) => path.resolve(b));
if (process.platform !== "win32" || !bins.length || bins.length > 2) throw new Error("Windows only: supply a binary and optionally a previous build");
const measure = fileURLToPath(new URL("peak.ps1", import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bleedability-peak-"));
const page = path.join(dir, "page.html");
const output = path.join(dir, "article.txt");
const paragraph = "<p>" + "An ordinary sentence with several words, repeated to fill the paragraph. ".repeat(5) + "</p>\n";
const page10 = (chunk) => chunk.repeat(Math.ceil(10 * 1024 * 1024 / chunk.length));
// Tags that make no nodes, before enough real nodes to have a large arena reserved.
const fake = page10("<a>x");
const short = "<p>An ordinary sentence with several words, and a comma or two in it.</p>\n".repeat(4500);
const cases = [
  ["Paragraphs", paragraph],
  ["Unclosed paragraphs with text", "<p>x"],
  ["Empty paragraphs", "<p>"],
  ["Empty bold elements", "<b></b>"],
  ["Nested tables", "<table><tr><td>"],
  ["Unclosed paragraphs with a node limit", "<p>x", "--max-nodes 100000"],
  ["Tags in a script (script-8k)", `<script>${fake}</script>${short}`],
  ["Tags in a comment", `<!--${fake}-->${short}`],
  ["Tags in an attribute", `<p title="${fake}">x</p>${short}`],
];
try {
  console.log("| 10 MiB input | Peak MiB | Committed MiB |" + (bins[1] ? " Previous peak | Previous committed |" : ""));
  console.log("|---|---:|---:|" + (bins[1] ? "---:|---:|" : ""));
  for (const [name, chunk, flags = ""] of cases) {
    fs.writeFileSync(page, "<!doctype html><html><head><title>Example</title></head><body>" + page10(chunk));
    let previous;
    const peaks = bins.map((exe) => {
      fs.rmSync(output, { force: true });
      const env = { ...process.env, BENCH_EXE: exe, BENCH_ARGS: `"${page}" --format text ${flags}`, BENCH_OUT: output };
      const args = ["-NoProfile", "-File", measure, "-Commit"];
      if (flags) args.push("-ExpectNodeLimit");
      const kb = execFileSync("powershell", args, { env, encoding: "utf8" }).trim().split(/\s+/).map(Number);
      if (kb.length !== 2 || !kb.every((n) => n > 0)) throw new Error(`Invalid memory reading on ${name}`);
      const result = fs.readFileSync(output);
      if (previous && !result.equals(previous)) throw new Error(`Output changed on ${name}`);
      previous = result;
      return kb.map((n) => (n / 1024).toFixed(1)).join(" | ");
    });
    console.log(`| ${name} | ${peaks.join(" | ")} |`);
  }
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
