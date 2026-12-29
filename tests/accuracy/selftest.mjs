// Exercise cache hits and invalidation with the real CLI and a synthetic development set.
// Usage: node tests/accuracy/selftest.mjs --bin dist/bleedability.exe
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const data = fs.mkdtempSync(path.join(os.tmpdir(), "wcxb-"));
const scorer = fileURLToPath(new URL("./score.mjs", import.meta.url));
const run = () => spawnSync(process.execPath, [
  scorer, "--engines", "default", "--jobs", "1", "--data", data, ...process.argv.slice(2),
], { encoding: "utf8" });
const page = (word) => `<article><p>${(word + " ").repeat(70)}</p></article>`;
const url = "https://example.com/";
const pack = path.join(data, "dev.bin");
const annotations = (word) => {
  // The second URL exceeds the stream header limit, so that request always fails.
  const rows = [url, url + "x".repeat(65536)].map((url, i) => JSON.stringify({
    id: String(i), url, type: "article", text: (word + " ").repeat(70), offset: i * page(word).length, length: page(word).length,
  }));
  fs.writeFileSync(path.join(data, "dev.jsonl"), rows.join("\n"));
};
const check = (score, cached = false) => {
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes(`| all | 2 | ${score} |`), r.stdout);
  assert.match(r.stdout, /default: 1 page failed and counts as empty/);
  assert.equal(r.stderr.includes("request 2"), !cached);
};
try {
  fs.writeFileSync(pack, page("red").repeat(2));
  annotations("red");
  check("0.5000");
  check("0.5000", true);
  fs.writeFileSync(pack, page("tan").repeat(2));
  check("0.0000");
  annotations("tan");
  check("0.5000");
  fs.truncateSync(pack, 1);
  assert.match(run().stderr, /truncated/);
  console.log("WCXB cache checks passed");
} finally {
  fs.rmSync(data, { recursive: true, force: true });
}
