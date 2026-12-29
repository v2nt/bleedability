// node tests/scale/run.mjs --corpus DIR --bin EXE --out DIR [--workers 3] [--limit N] [--oracle 2000]
//   [--seed 1] [--timeout 20000] [--only ID,ID]
// Runs every page of a manifest through `--stream` processes and checks the answers. One Node
// process with a thread per worker; each thread keeps one child process at a time, so --workers 3
// means at most four processes. Results go to OUT/results.jsonl; a second start continues there and
// runs a page again if its file or its manifest row has changed.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

const BATCH = 40;
const hash = (s) => createHash("sha256").update(s).digest().readUInt32BE(0);
const sha = (b) => createHash("sha256").update(b).digest("hex");
const JSONF = ["--format", "json"];
// Flags of the single-file run of each page, chosen by its id: these must equal the stream's answer.
const SINGLE = ["json", "md", "html", "text", "outline", "max", "nolinks", "compat", "meta", "check"];

/** One `--stream` process, one page at a time. */
class Stream {
  constructor(bin, flags, timeout) { Object.assign(this, { bin, flags, timeout }); }
  start() {
    this.child = spawn(this.bin, ["--stream", ...this.flags], { stdio: ["pipe", "pipe", "ignore"] });
    parentPort.postMessage({ pid: this.child.pid });
    this.chunks = []; this.held = 0;
    this.child.stdin.on("error", () => {});
    this.child.stdout.on("data", (d) => { this.chunks.push(d); this.held += d.length; this.look(); });
    const c = this.child;
    c.on("error", (e) => this.settle({ fail: "crash", why: e.message }));
    c.on("close", (code, sig) => { if (this.child === c) { this.child = null; this.settle({ fail: "crash", why: `exit ${sig ?? code}` }); } });
  }
  look() {
    if (!this.done || this.held < (this.need ?? 1)) return;
    const all = Buffer.concat(this.chunks); this.chunks = [all];
    const nl = all.indexOf(10);
    if (nl < 0) { if (all.length > 100) this.settle({ fail: "protocol", why: "no answer line" }); return; }
    const m = /^(ok|error) (\d+)$/.exec(all.toString("latin1", 0, nl));
    if (!m) return this.settle({ fail: "protocol", why: all.toString("latin1", 0, Math.min(nl, 80)) });
    this.need = nl + 1 + +m[2];
    if (all.length < this.need) return;
    const body = Buffer.from(all.subarray(nl + 1, this.need)), extra = all.length - this.need;
    this.chunks = []; this.held = 0;
    if (extra) return this.settle({ fail: "protocol", why: `${extra} stray bytes` });
    this.settle({ [m[1]]: body });
  }
  settle(r) { const d = this.done; this.done = null; this.need = 1; clearTimeout(this.timer); if (d) d(r); }
  ask(p) {
    if (!this.child) this.start();
    return new Promise((done) => {
      this.done = done; this.need = 1;
      this.timer = setTimeout(() => { const c = this.child; this.child = null; c?.stdout.removeAllListeners("data"); c?.kill("SIGKILL"); this.settle({ fail: "hang", why: `over ${this.timeout} ms` }); }, this.timeout);
      this.child.stdin.write(`${p.body.length} ${p.url}${p.httpCharset ? ` ${p.httpCharset}` : ""}\n`);
      this.child.stdin.write(p.body);
    });
  }
  close() { return new Promise((done) => { const c = this.child; this.child = null; if (!c) return done(); c.once("close", done); c.stdin.end(); }); }
}

async function worker() {
  const { bin, corpus, timeout, seed, outDir } = workerData;
  const C = await import("./checks.mjs");
  const { reference } = await import("./reference.mjs");
  const strict = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  // A page can be missing or blocked, often by the virus scanner. That is not a failure of the binary.
  const readPage = (p) => { try { return fs.readFileSync(path.join(corpus, p.file)); } catch (e) { p.excluded = e.code ?? "unreadable"; } };
  parentPort.on("message", async (batch) => {
    const pages = batch.filter((p) => (p.body = readPage(p)));
    for (const p of batch) if (p.excluded) parentPort.postMessage({ result: { id: p.id, url: p.url, sizeClass: p.sizeClass, row: p.row, page: null, excluded: p.excluded, f: [] } });
    if (!pages.length) return parentPort.postMessage({ idle: true });
    const limit = pages[0].limit; // One for the whole batch: see `next`.
    const configs = { json: JSONF, md: [], html: ["--format", "html"], text: ["--format", "text"], meta: ["--metadata-only"], outline: ["--outline"],
      max: ["--max-chars", String(limit)], nolinks: ["--no-links"], check: ["--check"], compat: ["--compat", ...JSONF], again: JSONF, compatcheck: ["--compat", "--check"] };
    for (const p of pages) { p.outs = {}; p.f = []; p.ms = 0; }
    const at = (p, stage) => parentPort.postMessage({ at: p.id, stage });
    const fail = (p, name, r) => {
      p.f.push([`${r.fail}:${name}`, r.why]);
      const dir = path.join(outDir, "failures"); fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${p.id}.html`), p.body);
      fs.writeFileSync(path.join(dir, `${p.id}.json`), JSON.stringify({ url: p.url, warc: p.warc, offset: p.offset, length: p.length, httpCharset: p.httpCharset, flags: configs[name], ...r }));
    };
    for (const [name, flags] of Object.entries(configs)) {
      const s = new Stream(bin, flags, timeout);
      // The repeated run goes backwards, so a page that changes the next one shows up.
      for (const p of name === "again" ? [...pages].reverse() : pages) {
        if (name === "compatcheck" && !p.oracle) continue;
        at(p, name);
        const t = performance.now(), r = await s.ask(p);
        p.ms = Math.max(p.ms, performance.now() - t);
        if (r.fail) fail(p, name, r); else p.outs[name] = r;
      }
      await s.close();
    }
    for (const p of pages) {
      const o = p.outs, name = SINGLE[hash(`${seed}/single/${p.id}`) % SINGLE.length];
      at(p, "single");
      const want = o[name];
      if (want) {
        const r = spawnSync(bin, [path.join(corpus, p.file), "--url", p.url, ...(p.httpCharset ? ["--charset", p.httpCharset] : []), ...configs[name]], { maxBuffer: 1 << 28, timeout, killSignal: "SIGKILL" });
        // This process has just read the file, so something else is in the way, most likely the virus scanner.
        if (r.status === 1 && /cannot read/.test(r.stderr)) p.excluded = "blocked";
        else if (r.error || (r.status !== 0 && !(r.status === 1 && (want.error || name === "check")))) p.f.push([`single:exit ${r.status}`, `${name} ${r.error?.message ?? r.stderr}`.slice(0, 200)]);
        else if (want.ok && !r.stdout.equals(want.ok)) p.f.push(["single:differs from stream", `${name} ${r.stdout.length} / ${want.ok.length} bytes`]);
        else if (want.error && r.status === 0) p.f.push(["single:accepts what stream refuses", String(want.error)]);
      }
      if (o.json?.ok && o.again?.ok && !o.json.ok.equals(o.again.ok)) p.f.push(["determinism", ""]);
      const errors = Object.entries(o).filter(([, r]) => r.error);
      if (errors.length) p.f.push([`refused:${String(errors[0][1].error).slice(0, 60)}`, errors.map(([n]) => n).join()]);
      at(p, "checks");
      const s = {};
      for (const [n, r] of Object.entries(o)) if (r.ok) { try { s[n] = strict.decode(r.ok); } catch { p.f.push([`utf8:${n}`, ""]); s[n] = r.ok.toString("utf8"); } }
      let stat = {}, ref = null;
      const guard = (label, run) => { try { p.f.push(...run()); } catch (e) { p.f.push([`harness:${label}`, String(e.stack).slice(0, 300)]); } };
      const all = ["json", "md", "html", "text", "meta", "outline", "max", "nolinks", "compat"].every((n) => s[n] !== undefined);
      if (all) {
        let j, c, meta;
        guard("parse", () => { try { j = JSON.parse(s.json); c = JSON.parse(s.compat); meta = JSON.parse(s.meta); return []; } catch (e) { return [["json:invalid", e.message]]; } });
        if (j && c && meta) {
          const source = decode(p), doc = C.parse5.parse(source);
          let html;
          guard("json", () => C.checkJson(j, meta, s));
          guard("html", () => { html = C.checkHtml(s.html); return html.out; });
          guard("compat html", () => C.checkHtml(c.content).out.map(([k, d]) => [`compat-${k}`, d]));
          guard("md", () => C.checkMarkdown(s.md, s.text, html.root));
          guard("outline", () => C.checkOutline(s.outline, s.md));
          guard("max", () => C.checkMax(s.max, s.md, limit).map(([k, d]) => [k, `limit ${limit} ${d}`]));
          guard("nolinks", () => C.checkNoLinks(s.nolinks));
          guard("words", () => C.checkWords(j, s.text, c, source, doc));
          guard("quality", () => { const q = C.checkQuality(j, c, doc, p.body.length); stat = q.stat; return q.out; });
          if (p.oracle) { at(p, "oracle"); guard("oracle", () => { ref = reference(source, p.url, c, s.compatcheck); return ref.out; }); }
        }
      }
      const { id, url, warc, offset, length, bytes, lang, sizeClass, httpCharset } = p;
      parentPort.postMessage({ result: { id, url, warc, offset, length, bytes, lang, sizeClass, httpCharset, row: p.row, page: p.excluded ? null : sha(p.body), check: s.check?.trim(), ms: Math.round(p.ms), stat, oracle: ref?.state ?? (p.oracle ? "not run" : undefined), excluded: p.excluded, f: p.f } });
      p.body = p.outs = null;
    }
    parentPort.postMessage({ idle: true });
  });
  parentPort.postMessage({ idle: true });
}

/** The page as text, by the order README gives for --charset: mark, header, valid UTF-8, meta, windows-1252. */
export function decode(p) {
  const b = p.body, as = (label) => { try { return new TextDecoder(label).decode(b); } catch { return null; } };
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return as("utf-8");
  if (b[0] === 0xfe && b[1] === 0xff) return as("utf-16be");
  if (b[0] === 0xff && b[1] === 0xfe) return as("utf-16le");
  const head = p.httpCharset && as(p.httpCharset);
  if (head) return head;
  try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch {}
  const m = /<meta(?=[\s/])[^>]{0,200}[\s"';/]charset\s*=\s*["']?\s*([A-Za-z0-9_:.\-]+)/i.exec(b.toString("latin1", 0, 1 << 20).replace(/<!--[^]*?-->/g, ""));
  const label = m && /^utf-?16/i.test(m[1]) ? "utf-8" : m?.[1];
  return (label && as(label)) || as("windows-1252");
}

async function main() {
  const opt = { workers: 3, oracle: 2000, seed: 1, timeout: 20000, limit: Infinity };
  for (let i = 2; i < process.argv.length; i += 2) {
    const k = process.argv[i].replace(/^--/, "");
    if (!["corpus", "bin", "out", "workers", "limit", "oracle", "seed", "timeout", "only"].includes(k) || process.argv[i + 1] === undefined) { console.error(`unknown or incomplete argument: ${process.argv[i]}`); process.exit(2); }
    opt[k] = typeof opt[k] === "number" ? Number(process.argv[i + 1]) : process.argv[i + 1];
  }
  if (!opt.corpus || !opt.bin || !opt.out) { console.error("--corpus, --bin and --out are required"); process.exit(2); }
  if (!(opt.workers >= 1)) { console.error("--workers must be 1 or more"); process.exit(2); }
  os.setPriority(os.constants.priority.PRIORITY_LOW); // Children inherit it on Windows; elsewhere use `nice`.
  const bin = path.resolve(opt.bin), out = path.resolve(opt.out), file = path.join(out, "results.jsonl");
  fs.mkdirSync(out, { recursive: true });
  const info = { bin, sha256: createHash("sha256").update(fs.readFileSync(bin)).digest("hex"), corpus: path.resolve(opt.corpus), seed: opt.seed, oracle: opt.oracle, limit: Number.isFinite(opt.limit) ? opt.limit : null, only: opt.only ?? null };
  const infoFile = path.join(out, "run.json");
  if (fs.existsSync(infoFile) && JSON.stringify(JSON.parse(fs.readFileSync(infoFile, "utf8"))) !== JSON.stringify(info)) { console.error(`${out} holds a run with other settings or another binary; use a new --out`); process.exit(2); }
  fs.writeFileSync(infoFile, JSON.stringify(info));
  const lines = async function* (f) { for await (const l of readline.createInterface({ input: fs.createReadStream(f) })) if (l) yield l; };
  const manifest = path.join(opt.corpus, "manifest.jsonl"), pageSha = (p) => { try { return sha(fs.readFileSync(path.join(opt.corpus, p.file))); } catch { return null; } };
  // An earlier result counts only while the manifest row and the bytes of the page are the ones it was made from.
  const done = new Set(), earlier = new Map();
  if (fs.existsSync(file)) {
    let n = 0;
    for await (const l of lines(file)) { n++; try { const r = JSON.parse(l); earlier.set(r.id, { n, row: r.row, page: r.page }); } catch {} }
    for await (const l of lines(manifest)) {
      const p = JSON.parse(l), r = earlier.get(p.id);
      if (r && r.page && !p.excluded && r.row === sha(JSON.stringify(p)) && r.page === pageSha(p)) done.add(p.id);
    }
    const part = fs.openSync(`${file}.part`, "w");
    n = 0;
    for await (const l of lines(file)) { n++; try { const { id } = JSON.parse(l); if (done.has(id) && earlier.get(id).n === n) fs.writeSync(part, `${l}\n`); } catch {} }
    fs.closeSync(part);
    fs.renameSync(`${file}.part`, file);
    const stale = [...earlier.keys()].filter((id) => !done.has(id));
    for (const id of stale) for (const end of ["html", "json"]) fs.rmSync(path.join(out, "failures", `${id}.${end}`), { force: true });
    if (stale.length) console.log(`${stale.length} earlier results dropped: the page or its manifest row has changed`);
  }
  let total = 0;
  for await (const l of lines(manifest)) total++;
  const only = opt.only && new Set(opt.only.split(",")), share = opt.oracle / Math.min(total, opt.limit);
  const source = (async function* () {
    let n = 0;
    for await (const l of lines(manifest)) {
      if (n++ >= opt.limit) return;
      const p = JSON.parse(l);
      p.row = sha(JSON.stringify(p));
      if (p.excluded || done.has(p.id) || (only && !only.has(p.id))) continue;
      p.oracle = hash(`${opt.seed}/oracle/${p.id}`) / 2 ** 32 < share * 1.03; // A little over, so that the count is reached.
      p.limit = [60, 300, 1500, 6000][hash(`${opt.seed}/${p.id}`) % 4];
      yield p;
    }
  })();
  const again = [], waiting = new Map(), sink = fs.createWriteStream(file, { flags: "a" }), started = Date.now();
  let count = 0;
  const write = (r) => { sink.write(`${JSON.stringify(r)}\n`); if (++count % 500 === 0) console.log(`${count + done.size} pages, ${Math.round((Date.now() - started) / 1000)} s`); };
  const next = async () => {
    // One process takes one --max-chars, so a batch holds pages of one limit. The limit comes from the
    // page alone: a page gets the same one whatever else is in the run.
    if (again.length) {
      const { limit } = again[0], b = again.filter((p) => p.limit === limit).slice(0, BATCH);
      for (const p of b) again.splice(again.indexOf(p), 1);
      return b;
    }
    for (;;) {
      const { value, done: end } = await source.next();
      if (end) return [...waiting.values()].find((b) => b.length)?.splice(0, BATCH) ?? [];
      const b = waiting.get(value.limit) ?? [];
      waiting.set(value.limit, b);
      if (b.push(value) === BATCH) return b.splice(0, BATCH);
    }
  };
  let pull = Promise.resolve();
  await Promise.all(Array.from({ length: opt.workers }, () => new Promise((finish) => {
    const launch = () => {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { bin, corpus: opt.corpus, timeout: opt.timeout, seed: opt.seed, outDir: out }, resourceLimits: { maxOldGenerationSizeMb: 3000 } });
      let pages = [], where = null, pid = 0, timer, over = false;
      const lost = async (why) => { // The harness itself failed on a page: note it, go on without that step.
        if (over) return;
        over = true; clearTimeout(timer);
        await w.terminate();
        if (pid) try { process.kill(pid); } catch {}
        const p = pages.find((x) => x.id === where?.id);
        if (p && where.stage === "oracle") { p.oracle = false; p.skipped = why; again.push(...pages); } else {
          if (p) write({ id: p.id, url: p.url, warc: p.warc, offset: p.offset, length: p.length, bytes: p.bytes, row: p.row, page: pageSha(p), stat: {}, f: [[`harness:${why} in ${where.stage}`, ""]] });
          again.push(...pages.filter((x) => x !== p));
        }
        launch();
      };
      const watch = () => { clearTimeout(timer); timer = setTimeout(() => lost("no answer for 120 s"), 120000); };
      w.on("message", async (m) => {
        if (over) return;
        if (m.pid) pid = m.pid;
        if (m.at) where = { id: m.at, stage: m.stage };
        if (m.result) { const p = pages.find((x) => x.id === m.result.id); if (p.skipped) m.result.oracle = `reference: ${p.skipped}`; write(m.result); pages = pages.filter((x) => x !== p);
          if (m.result.excluded) { // Stop at once: if the virus scanner did it, `corpus.py scan` removes the page. The same command resumes.
            over = true;
            console.log(`page ${p.id} cannot be read (${m.result.excluded}), perhaps because of the virus scanner: run corpus.py scan, then this command again`);
            return sink.end(() => process.exit(3));
          }
        }
        if (m.idle) {
          clearTimeout(timer);
          const turn = pull.then(next); pull = turn.then(() => {});
          pages = await turn;
          if (!pages.length) { over = true; await w.terminate(); return finish(); }
          w.postMessage(pages);
        }
        watch();
      });
      w.on("error", (e) => lost(String(e.code ?? e.message)));
    };
    launch();
  })));
  sink.end();
  console.log(`finished: ${count} pages now, ${count + done.size} in all`);
}
if (isMainThread) { if (process.argv[1] === fileURLToPath(import.meta.url)) await main(); } else await worker();
