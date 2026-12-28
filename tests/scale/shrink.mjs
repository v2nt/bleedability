// node tests/scale/shrink.mjs --bin EXE --corpus DIR --id N [--seconds 40] [--field byline]
// Cuts a page down while `--compat` still differs from Readability in the same field, or while the
// binary still crashes. The result shows the cause; it is page content, so write the reproduction yourself.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { decode } from "./run.mjs";
import { reference } from "./reference.mjs";
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const bin = path.resolve(arg("--bin")), corpus = arg("--corpus"), id = String(arg("--id")).padStart(7, "0");
const page = fs.readFileSync(path.join(corpus, "manifest.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).find((p) => p.id === id);
page.body = fs.readFileSync(path.join(corpus, page.file));
let field = arg("--field"), last = "";
const fails = (html) => {
  const r = spawnSync(bin, ["--compat", "--format", "json", "--charset", "utf-8", "--url", page.url], { input: html, encoding: "utf8", maxBuffer: 1 << 28, timeout: 20000 });
  if (r.status !== 0) return (field ??= "crash") === "crash";
  if (field === "crash") return false;
  const { out } = reference(html, page.url, JSON.parse(r.stdout));
  const hit = out.find(([k]) => k === `compat:${field}`) ?? (field ? null : out[0]);
  if (!hit) return false;
  field ??= hit[0].slice(7);
  last = hit[1];
  return true;
};
let toks = decode(page).match(/<(script|style)\b[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->|<[^>]*>|[^<]+|</gi);
if (!fails(toks.join(""))) { console.log("no difference on the whole page"); process.exit(1); }
const end = Date.now() + 1000 * +arg("--seconds", 40);
for (let size = toks.length >> 1; size >= 1 && Date.now() < end; ) {
  let cut = false;
  for (let at = 0; at < toks.length && Date.now() < end; ) {
    const less = [...toks.slice(0, at), ...toks.slice(at + size)];
    if (less.length && fails(less.join(""))) { toks = less; cut = true; } else at += size;
  }
  if (size > 1) size >>= 1; else if (!cut) break;
}
const html = toks.join("");
fails(html);
console.log(`${id} ${field}: ${toks.length} tokens, ${html.length} characters\n${last}\n${toks.map((t) => (t.length > 130 ? `${t.slice(0, 90)}…(${t.length})` : t)).join("").replace(/\n\s*\n/g, "\n").slice(0, +arg("--show", 900))}`);
