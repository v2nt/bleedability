// Decodes every byte and byte pair of each legacy encoding with the binary and with Node's
// TextDecoder. Usage: node tests/cli/charsets.mjs BIN
import { spawnSync } from "node:child_process";
import { closeSync, mkdtempSync, openSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const bin = process.argv[2];
const tmp = mkdtempSync(join(tmpdir(), "bleedability-charsets-"));
process.on("exit", () => rmSync(tmp, { recursive: true, force: true }));
const page = join(tmp, "page.html");
const singles = ("ibm866 iso-8859-2 iso-8859-3 iso-8859-4 iso-8859-5 iso-8859-6 iso-8859-7 iso-8859-8 iso-8859-8-i " +
  "iso-8859-10 iso-8859-13 iso-8859-14 iso-8859-15 iso-8859-16 koi8-r koi8-u macintosh windows-874 windows-1250 " +
  "windows-1251 windows-1252 windows-1253 windows-1254 windows-1255 windows-1256 windows-1257 windows-1258 x-mac-cyrillic").split(" ");
// Node departs from the standard for undefined pairs in these, so only pairs it reads as one
// ordinary character are compared.
const loose = ["big5", "euc-kr", "euc-jp", "shift_jis"];
const pairs = ["gbk", "gb18030", "big5", "euc-kr", "euc-jp", "shift_jis"];
const extra = {
  gb18030: [[0x81, 0x30, 0x81, 0x30], [0x90, 0x30, 0x81, 0x30], [0x81, 0x35, 0xf4, 0x37], [0x94, 0x39, 0xda, 0x33]],
  "euc-jp": [[0x8f, 0xb0, 0xa1], [0x8f, 0xb0, 0x41], [0x8e, 0xb1]],
};
const jp = [0x1b, 0x24, 0x42, 0x46, 0x7c, 0x4b, 0x5c, 0x1b, 0x28, 0x4a, 0x5c, 0x1b, 0x28, 0x42, 0x2e];
// Node 22 lacks the first of these and departs from the standard in the others; Node 24 follows it.
// One byte of each with the standard's answer shows whether this Node can serve as the reference.
const probes = { "iso-8859-16": [0xa4, "\u20ac"], "koi8-u": [0xae, "\u045e"], "windows-874": [0xdb, "\ufffd"], "windows-1253": [0xaa, "\ufffd"], "windows-1255": [0xca, "\u05ba"] };
const follows = ([name, [byte, want]]) => { try { return new TextDecoder(name).decode(Uint8Array.of(byte)) === want; } catch { return false; } };
const absent = Object.entries(probes).filter((p) => !follows(p)).map(([name]) => name);
let bad = 0;
for (const name of [...singles, ...pairs, "iso-2022-jp"]) {
  if (absent.includes(name)) { console.log(`SKIP ${name}: this Node does not decode it as the standard says`); continue; }
  const cells = [];
  if (singles.includes(name)) for (let x = 0x80; x < 256; x++) cells.push([x]);
  if (pairs.includes(name)) for (let x = 0x80; x < 256; x++) for (let y = 0x40; y < 256; y++) cells.push([x, y]);
  cells.push(...(extra[name] ?? []));
  if (name === "iso-2022-jp") cells.push(jp);
  // A newline ends each cell, so a mistake in one cannot spill into the next.
  const body = cells.flatMap((c) => [...c, 0x0a]);
  const html = Buffer.concat([Buffer.from(`<meta charset="${name}"><title>t</title><article><pre>\nstart, `), Buffer.from(body), Buffer.from("</pre></article>")]);
  // Stdin is a file here: on macOS, Node's `input` sometimes never ends, for any program that reads it.
  writeFileSync(page, html);
  const stdin = openSync(page, "r");
  const run = spawnSync(bin, ["--format", "text"], { stdio: [stdin, "pipe", "pipe"], maxBuffer: 1 << 27, timeout: 60000 });
  closeSync(stdin);
  if (run.error) throw run.error;
  const clean = (s) => s.split("\n").map((l) => l.replace(/[<&]/g, "").trim());
  const got = clean(run.stdout.toString("utf8"));
  const from = got.findIndex((l) => l.startsWith("start,"));
  const want = clean(new TextDecoder(name).decode(Buffer.concat([Buffer.from("start, "), Buffer.from(body)])));
  const skip = (w) => loose.includes(name) && !/^(start, )?[^\x00-\x9f\ue000-\uf8ff\ufffd]$/u.test(w);
  const known = { big5: ["f9,fe"], "euc-jp": ["8e,e0", "8e,e1", "8e,e2", "8e,e3", "8e,e4"] }[name] ?? [];
  let miss = 0, first = "";
  want.forEach((w, i) => {
    if (w && !skip(w) && !known.includes(cells[i]?.map((x) => x.toString(16)).join()) && (got[from + i] ?? "") !== w && !miss++) first = `${cells[i]?.map((x) => x.toString(16))} got ${JSON.stringify(got[from + i])} want ${JSON.stringify(w)}`;
  });
  if (miss || run.status) { bad++; console.log(`${name}: ${miss} of ${cells.length} differ, exit ${run.status}: ${first}`); }
}
console.log(bad ? `${bad} encodings differ` : `PASS ${singles.length + pairs.length + 1 - absent.length} encodings`);
process.exit(bad ? 1 : 0);
