// Downloads the WCXB benchmark (Murrough Foley, CC-BY-4.0) at a pinned commit and checks it.
// Usage: node tests/accuracy/fetch.mjs [--data dist/wcxb]
// The pages belong to their publishers and are never committed. They are stored as one pack per
// split (SPLIT.bin, SPLIT.jsonl), so that nobody opens a held-out page by accident.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const REPO = "https://github.com/Murrough-Foley/web-content-extraction-benchmark";
const COMMIT = "c039d5ee9f5a3a984a0e167e63aacd04e76e78a9";
// SHA-256 over "PATH LENGTH\n" and the bytes of every file under dev/ and test/, in path order.
const SHA256 = "f9c4507d87b729725e3b7a1bdd272ed955298376334fd6905ddf8b3e910dae41";
const COUNT = { dev: 1497, test: 511 };

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const data = path.resolve(args.includes("--data") ? args[args.indexOf("--data") + 1] : path.join(root, "dist/wcxb"));
const git = path.join(data, "download.git");
const run = (...argv) => {
  const p = spawnSync("git", ["-C", git, ...argv], { maxBuffer: 1 << 28 });
  if (p.error || p.status !== 0) throw new Error(`git ${argv[0]}: ${p.error?.message ?? p.stderr}`);
  return p.stdout;
};

if (fs.existsSync(path.join(data, "done"))) {
  console.log(`already in ${data}`);
  process.exit(0);
}
fs.mkdirSync(git, { recursive: true });
if (!fs.existsSync(path.join(git, "HEAD"))) run("init", "-q", "--bare");
if (spawnSync("git", ["-C", git, "cat-file", "-e", COMMIT]).status !== 0) run("fetch", "-q", "--depth", "1", REPO, COMMIT);

const files = run("ls-tree", "-r", COMMIT, "dev", "test")
  .toString("utf8")
  .split("\n")
  .filter((l) => /\/(html\/\d+\.html\.gz|ground-truth\/\d+\.json)$/.test(l))
  .map((l) => ({ blob: l.split(/\s/)[2], name: l.split("\t")[1] }))
  .sort((a, b) => (a.name < b.name ? -1 : 1));
const child = spawn("git", ["-C", git, "cat-file", "--batch"], { stdio: ["pipe", "pipe", "inherit"] });
child.stdin.end(files.map((f) => `${f.blob}\n`).join(""));
const chunks = [];
for await (const c of child.stdout) chunks.push(c);
const all = Buffer.concat(chunks);
const hash = createHash("sha256");
const bytes = new Map();
let at = 0;
for (const f of files) {
  const line = all.indexOf(10, at);
  const size = Number(all.toString("latin1", at, line).split(" ")[2]);
  const body = all.subarray(line + 1, line + 1 + size);
  at = line + 2 + size;
  hash.update(`${f.name} ${size}\n`).update(body);
  bytes.set(f.name, body);
}
const sum = hash.digest("hex");
if (sum !== SHA256) throw new Error(`checksum is ${sum}, expected ${SHA256}; nothing was written`);

for (const split of ["dev", "test"]) {
  const out = fs.openSync(path.join(data, `${split}.bin`), "w");
  const rows = [];
  let offset = 0;
  for (const f of files.filter((x) => x.name.startsWith(`${split}/ground-truth/`))) {
    const id = path.basename(f.name, ".json");
    const truth = JSON.parse(bytes.get(f.name).toString("utf8"));
    const html = zlib.gunzipSync(bytes.get(`${split}/html/${id}.html.gz`));
    const type = truth._internal?.page_type?.primary ?? "article";
    const g = truth.ground_truth;
    fs.writeSync(out, html);
    rows.push(JSON.stringify({ id, url: truth.url, type: type === "category" ? "collection" : type, title: g.title, author: g.author, text: g.main_content || "", offset, length: html.length }));
    offset += html.length;
  }
  fs.closeSync(out);
  if (rows.length !== COUNT[split]) throw new Error(`${split} has ${rows.length} pages, expected ${COUNT[split]}`);
  fs.writeFileSync(path.join(data, `${split}.jsonl`), rows.join("\n"));
  console.log(`${split}: ${rows.length} pages, ${(offset / 1e6).toFixed(0)} MB`);
}
fs.writeFileSync(path.join(data, "done"), `${COMMIT} ${SHA256}\n`);
