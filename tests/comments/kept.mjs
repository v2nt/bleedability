// Checks on every fixture that --keep-comments loses no article text: each line of more than 40
// characters in the default text output must still be there with the option.
//   node tests/comments/kept.mjs --bin dist/bleedability.exe
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";

const at = process.argv.indexOf("--bin");
if (at < 0 || !process.argv[at + 1]) {
  console.error("usage: node tests/comments/kept.mjs --bin PATH");
  process.exit(2);
}
const bin = path.resolve(process.argv[at + 1]);
const root = path.resolve(import.meta.dirname, "../fixtures/test-pages");
const pages = fs.readdirSync(root).filter((n) => fs.existsSync(path.join(root, n, "source.html"))).sort();

const text = (page, ...more) => new Promise((done, fail) => {
  const args = ["--format", "text", ...more, path.join(root, page, "source.html")];
  execFile(bin, args, { maxBuffer: 1 << 28, timeout: 60000 }, (error, out) => (error ? fail(new Error(`${page}: ${error.message}`)) : done(out)));
});
const lines = (out) => out.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => l.length > 40);

let checked = 0;
let bad = 0;
const queue = [...pages];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let page = queue.shift(); page; page = queue.shift()) {
    try {
      const plain = lines(await text(page));
      const kept = new Set(lines(await text(page, "--keep-comments")));
      const lost = plain.filter((l) => !kept.has(l));
      checked += plain.length;
      if (lost.length) {
        bad++;
        console.log(`${page}: ${lost.length} of ${plain.length} lines lost, first: ${lost[0].slice(0, 80)}`);
      }
    } catch (error) {
      bad++;
      console.log(error.message);
    }
  }
}));
console.log(`${pages.length} fixtures, ${checked} lines, ${bad} with lost text`);
process.exit(bad || pages.length < 130 || checked === 0 ? 1 : 0);
