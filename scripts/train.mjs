// Reads every test page in both modes and all four formats, for the counts of scripts/build.sh.
// Usage: node scripts/train.mjs BIN
import fs from "node:fs";
import { open } from "../tests/bench/stream.mjs";

const root = "tests/fixtures/test-pages";
const pages = fs.readdirSync(root).sort().map((name) => fs.readFileSync(`${root}/${name}/source.html`));
if (pages.length < 100) throw new Error(`only ${pages.length} test pages in ${root}`);
const runs = [];
for (const mode of [[], ["--compat"]]) for (const format of ["md", "html", "text", "json"]) runs.push([...mode, "--format", format]);
const read = async (args) => {
  const s = open(process.argv[2], args);
  for (const page of pages) await s.extract(page, "https://example.com/a/");
  await s.close();
};
// Two at a time. The processes add their counts to one file when they end.
await Promise.all([0, 1].map(async (k) => { for (let i = k; i < runs.length; i += 2) await read(runs[i]); }));
