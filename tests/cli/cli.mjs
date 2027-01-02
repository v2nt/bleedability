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
    const long = (n) => spawnSync(bin, ["--stream"], { input: `3 ${"x".repeat(n - 2)}\nabc`, timeout: 60000 }).status;
    check("--stream takes a request line of 65536 bytes and no more", long(65536) === 0 && long(65537) === 1 && long(67000) === 1, [long(65536), long(65537), long(67000)]);
    const linked = `<article><p>${"Some words, and more of them. ".repeat(20)}<a href="/x">x</a></p></article>`;
    const spaced = spawnSync(bin, ["--stream"], { input: `${linked.length}   https://a.b/c/\n${linked}`, encoding: "utf8", timeout: 60000 });
    check("--stream takes more than one space before the URL", spaced.stdout.includes("https://a.b/x"), spaced.stdout + spaced.stderr);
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

  for (const [name, bytes] of Object.entries({ pdf: "%PDF-1.7\n", zip: "PK\x03\x04", gzip: "\x1f\x8b\x08", png: "\x89PNG\r\n\x1a\n", late: "\n \r\n%PDF-1.7\n", elf: "\x7fELF\x02", exe: "MZ\x90\0\x03", wasm: "\0asm\x01", webp: "RIFF\x24\0\0\0WEBPVP8 ", sqlite: "SQLite format 3\0", mp4: "\0\0\0\x18ftypmp42", bmp: "BM6\0\0\0\0\0\0\x006\0\0\0", ico: "\0\0\x01\0\x01\0\x10\x10", tiff: "II*\0", macho: "\xcf\xfa\xed\xfe", fat: "\xca\xfe\xba\xbe" })) {
    put(`${name}.html`, Buffer.concat([Buffer.from(bytes, "latin1"), Buffer.alloc(64)]));
    check(`rejects ${name}`, run(`${name}.html`).status === 1);
  }
  // The declaration at the end is cut off just where the arena has to grow.
  put("cut.html", `<!doctype html><title>T</title><script>${"<a>x".repeat(270000)}</script><body>${`<p>${words}</p>`.repeat(10)}${"<br>".repeat(8195)}<!x`);
  r = run("cut.html");
  check("a page cut off inside a declaration is read", r.status === 0, r.stderr);
  put("letters.html", `BM, MZ and RIFF are signatures, and so is SQLite format 3. ${page()}`);
  check("text may start with the letters of a signature", run("letters.html").status === 0);

  for (const host of ["[::1]:8443", "media.example?x=1", "media.example#f", "user@media.example", "media.example:8443", "https://media.example", "media.example/v"]) {
    r = run("a.html", "--video-host", host);
    check(`--video-host refuses ${host}`, r.status === 2 && r.stderr.includes("without scheme, port or path"), r.stderr);
  }

  const styled = put("class.html", page(`<p class="keep drop">${words}</p>`));
  check("classes are dropped", !run(styled, "--format", "html").stdout.includes("keep"));
  const kept = run(styled, "--format", "html", "--keep-class", "keep").stdout;
  check("--keep-class", kept.includes('class="keep"'), kept);
  check("--keep-classes", run(styled, "--format", "html", "--keep-classes").stdout.includes('class="keep drop"'));
  const remark = i => `<li class="comment"><div class="comment-body"><p>Remark ${i}, which says, in one full sentence, what a reader thought of it.</p></div></li>`;
  put("comments.html", page("<p>Body.</p>").replace("</body>", `<h3>3 Comments</h3><ol class="commentlist">${[0, 1, 2].map(remark).join("")}</ol></body>`));
  check("comments below an article are left out", !run("comments.html").stdout.includes("Remark 1"));
  check("--keep-comments", run("comments.html", "--keep-comments").stdout.includes("Remark 1"));
  check("--keep-comments does not change --compat", run("comments.html", "--compat", "--keep-comments").stdout === run("comments.html", "--compat").stdout);
  put("apple/a.html", page());
  put("apple/._a.html", "\0\x05\x16\x07 attributes");
  r = run("--dir", "apple", "--out", "apple-out");
  check("--dir leaves out the attribute files of macOS", r.status === 0 && fs.readdirSync(at_tmp("apple-out")).filter(n => n.endsWith(".md")).join() === "a.md", r.status + r.stderr);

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

  // Output files: links, read-only files, redirected input, and --no-clobber under pressure.
  const plain = run("a.html").stdout;
  const temps = rel => fs.readdirSync(at_tmp(rel)).filter(name => name.includes("tmp"));
  const redirected = (rel, ...args) => {
    const fd = fs.openSync(at_tmp(rel), "r");
    try {
      return spawnSync(bin, args, { cwd: tmp, encoding: "utf8", timeout: 60000, stdio: [fd, "pipe", "pipe"] });
    } finally {
      fs.closeSync(fd);
    }
  };
  put("io/a.html", page());
  fs.linkSync(at_tmp("io/a.html"), at_tmp("io/hard.html"));
  for (const args of [["--out", "io/a.html"], ["-", "--out", "io/../io/a.html"], ["--out", "io/hard.html"], ["--out", "io/a.html", "--no-clobber"]]) {
    r = redirected("io/a.html", ...args);
    check(`< io/a.html ${args.join(" ")}`, r.status === 2 && read("io/a.html") === page(), r.status + r.stderr);
  }
  r = redirected("io/a.html", "--out", "io/a.md");
  check("< io/a.html --out io/a.md", r.status === 0 && read("io/a.md") === plain, r.status + r.stderr);
  // A pipe has no identity, but it is read to the end before the output is touched.
  put("io/pipe.html", page());
  await new Promise(done => {
    const child = spawn(bin, ["--out", "io/pipe.html"], { cwd: tmp, timeout: 60000 });
    const source = page();
    child.stdin.write(source.slice(0, 500));
    setTimeout(() => {
      check("output is untouched while input arrives", read("io/pipe.html") === source && temps("io").length === 0);
      child.stdin.end(source.slice(500));
    }, 300);
    child.on("close", status => done(check("pipe back into its source", status === 0 && read("io/pipe.html") === plain, status)));
  });
  put("io/limit.html", page());
  r = spawnSync(bin, ["--out", "io/limit.html", "--max-bytes", "50"], { cwd: tmp, input: page(), encoding: "utf8", timeout: 60000 });
  check("refused input keeps the output", r.status === 1 && read("io/limit.html") === page(), r.status + r.stderr);

  put("io/locked.md", "old");
  fs.chmodSync(at_tmp("io/locked.md"), 0o444);
  if (process.platform !== "win32" && process.getuid() === 0) skip("read-only output", "root may write any file");
  else {
    r = run("a.html", "--out", "io/locked.md");
    check("read-only output is kept", r.status === 1 && read("io/locked.md") === "old" && r.stderr.includes("read-only") && temps("io").length === 0, r.status + r.stderr);
  }
  fs.chmodSync(at_tmp("io/locked.md"), 0o644);
  r = run("a.html", "--out", "io/locked.md");
  check("writable output is replaced", r.status === 0 && read("io/locked.md") === plain, r.status + r.stderr);

  if (process.platform === "win32") skip("permissions of output files", "Windows has no mode bits");
  else {
    const mode = name => fs.statSync(at_tmp(name)).mode & 0o777;
    // Blood creates files as 0644, so a umask of 0002 does not make them writable for the group.
    const usual = 0o644 & ~process.umask();
    const made = [run("a.html", "--out", "io/new.md"), run("a.html", "--out", "io/kept.md", "--no-clobber")];
    check("new output has the usual permissions", made.every(x => x.status === 0) && mode("io/new.md") === usual && mode("io/kept.md") === usual, `${mode("io/new.md").toString(8)} ${mode("io/kept.md").toString(8)}`);
    put("io/private.md", "old");
    fs.chmodSync(at_tmp("io/private.md"), 0o600);
    r = run("a.html", "--out", "io/private.md");
    check("replaced output keeps its permissions", r.status === 0 && mode("io/private.md") === 0o600 && read("io/private.md") === plain, mode("io/private.md").toString(8));
  }

  put("io/real.md", "old");
  if (link("real.md", "io/link.md", "file")) {
    link("fresh.md", "io/dangling.md", "file");
    link("loop.md", "io/loop.md", "file");
    const is_link = rel => fs.lstatSync(at_tmp(rel)).isSymbolicLink();
    for (const rel of ["io/link.md", "io/dangling.md"]) {
      r = run("a.html", "--out", rel, "--no-clobber");
      check(`--no-clobber keeps ${rel}`, r.status === 1 && is_link(rel) && read("io/real.md") === "old" && !exists("io/fresh.md"), r.status + r.stderr);
    }
    r = run("a.html", "--out", "io/link.md");
    check("writes through a link", r.status === 0 && is_link("io/link.md") && read("io/real.md") === plain, r.status + r.stderr);
    r = run("a.html", "--out", "io/dangling.md");
    check("creates the file a link names", r.status === 0 && is_link("io/dangling.md") && read("io/fresh.md") === plain, r.status + r.stderr);
    r = run("a.html", "--out", "io/loop.md");
    check("a link to itself is refused", r.status === 1 && is_link("io/loop.md"), r.status + r.stderr);
    r = redirected("io/a.html", "--out", link("a.html", "io/in-link.html", "file") ? "io/in-link.html" : "io/a.html");
    check("redirected input through a link", r.status === 2 && read("io/a.html") === page(), r.status + r.stderr);
    put("io/dir/in/a.html", page("<p>first</p>"));
    put("io/dir/in/b.html", page("<p>second</p>"));
    fs.mkdirSync(at_tmp("io/dir/out"));
    link("a.md", "io/dir/out/b.md", "file");
    r = run("--dir", "io/dir/in", "--out", "io/dir/out");
    check("two pages never share one file through a link", r.status === 1 && read("io/dir/out/a.md").includes("first"), r.status + r.stderr);
  } else skip("--out is a symbolic link", "cannot create symbolic links");

  // Every process holds its whole input except the end, so that all of them write at once.
  const racers = 24;
  const versions = Array.from({ length: racers }, (_, i) => page(`<p>Version ${i} ends here, whole.</p>`, "").replace("<p>", `<p>Start ${i}. ${words.repeat(400)}</p><p>`));
  const start = (args, input) => {
    const child = spawn(bin, args, { cwd: tmp, timeout: 60000 });
    child.stdin.on("error", () => {});
    child.stderr.resume();
    const ready = new Promise(done => child.stdin.write(input, done));
    const ended = new Promise(done => child.on("close", (status, signal) => done({ status, signal })));
    return { child, ready, ended };
  };
  const expected = versions.map((input, i) => {
    // From a file: Node on macOS sometimes never closes a pipe given as `input`.
    put(`io/race-${i}.html`, input);
    return redirected(`io/race-${i}.html`).stdout;
  });
  check("racing inputs differ", new Set(expected).size === racers && expected.every(text => text.length > 100000));
  fs.mkdirSync(at_tmp("race"));
  for (let round = 0; round < 5; round++) {
    const target = `race/${round}.md`;
    const all = versions.map(input => start(["--out", target, "--no-clobber"], input));
    await Promise.all(all.map(p => p.ready));
    for (const p of all) p.child.stdin.end();
    let running = true;
    let partial = 0;
    const watch = (async () => {
      while (running) {
        if (exists(target) && !expected.includes(read(target))) partial += 1;
        await new Promise(done => setTimeout(done, 1));
      }
    })();
    const ends = await Promise.all(all.map(p => p.ended));
    running = false;
    await watch;
    const won = ends.flatMap((end, i) => (end.status === 0 ? [i] : []));
    const lost = ends.filter(end => end.status === 1).length;
    check(`race ${round}: one of ${racers} succeeds`, won.length === 1 && lost === racers - 1, JSON.stringify(ends));
    check(`race ${round}: the file is the winner's, never partial`, read(target) === expected[won[0]] && partial === 0, `partial ${partial}`);
  }
  check("race leaves no temporary files", fs.readdirSync(at_tmp("race")).length === 5, fs.readdirSync(at_tmp("race")).join());

  // A killed process may leave its temporary file, but never part of the output.
  fs.mkdirSync(at_tmp("killed"));
  let killed = 0;
  for (let i = 0; i < racers; i++) {
    const p = start(["--out", `killed/${i}.md`, "--no-clobber"], versions[i]);
    await p.ready;
    p.child.stdin.end();
    setTimeout(() => p.child.kill("SIGKILL"), i * 2);
    if ((await p.ended).status !== 0) killed += 1;
    check(`killed after ${i * 2} ms`, !exists(`killed/${i}.md`) || read(`killed/${i}.md`) === expected[i]);
  }
  console.log(`killed ${killed} of ${racers} writers`);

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

  // --dir follows no link below --out. Junctions need no privileges on Windows.
  const outside = () => fs.readdirSync(at_tmp("esc/archive")).join() + read("esc/archive/survey.md");
  const kind = process.platform === "win32" ? "junction" : "dir";
  put("esc/in/reports/survey.html", page());
  put("esc/in/plain.html", page());
  put("esc/archive/survey.md", "sentinel");
  fs.mkdirSync(at_tmp("esc/out"));
  fs.symlinkSync(at_tmp("esc/archive"), at_tmp("esc/out/reports"), kind);
  for (const extra of [[], ["--no-clobber"]]) {
    fs.rmSync(at_tmp("esc/out/plain.md"), { force: true });
    r = run("--dir", "esc/in", "--out", "esc/out", "--manifest", "esc/run.json", ...extra);
    const report = JSON.parse(read("esc/run.json"));
    check(`linked folder inside --out is refused ${extra}`, r.status === 1 && outside() === "survey.mdsentinel" && report.failed.length === 1 && report.failed[0].reason.includes("link or junction") && r.stderr.includes("reports") && report.written.length === 1 && exists("esc/out/plain.md"), r.status + r.stderr);
    fs.rmSync(at_tmp("esc/run.json"));
  }
  put("esc/deep/reports/new/survey.html", page());
  r = run("--dir", "esc/deep", "--out", "esc/out");
  check("no folder is made behind a link", r.status === 1 && outside() === "survey.mdsentinel", r.status + r.stderr);
  for (const [name, status] of [["run.json", 1], ["survey.md", 2]]) {
    r = run("--dir", "esc/in", "--out", "esc/out", "--manifest", `esc/out/reports/${name}`);
    check(`manifest ${name} behind a link inside --out is refused`, r.status === status && outside() === "survey.mdsentinel", r.status + r.stderr);
  }
  const spellings = [["absolute", at_tmp("esc/out/reports/m.json")]];
  if (process.platform === "win32") spellings.push(["with backslashes", "esc\\out\\reports\\m.json"]);
  if (fs.existsSync(at_tmp("ESC/OUT"))) spellings.push(["in another case", "ESC/OUT/reports/m.json"]);
  for (const [how, spelled] of spellings) {
    r = run("--dir", "esc/in", "--out", "esc/out", "--manifest", spelled);
    check(`manifest spelled ${how} is refused behind a link inside --out`, r.status === 1 && !exists("esc/archive/m.json") && r.stderr.includes("link or junction"), r.status + r.stderr);
    fs.rmSync(at_tmp("esc/archive/m.json"), { force: true });
  }
  r = run("--dir", "esc/in", "--out", "esc/out", "--manifest", at_tmp("esc/out/new/m.json"));
  check("manifest spelled absolute gets its missing folder below --out", exists("esc/out/new/m.json"), r.status + r.stderr);
  // Windows names one folder in many ways: drive-relative, as a share, or behind a device prefix.
  if (process.platform === "win32") {
    const full = at_tmp("esc/out");
    const drive = full.slice(0, 2);
    const rest = full.slice(2);
    const share = `localhost\\${drive[0].toLowerCase()}$${rest}`;
    const forms = [["a drive path", full], ["a \\\\?\\ path", `\\\\?\\${full}`], ["a //?/ path", `//?/${full.replaceAll("\\", "/")}`], ["a \\\\.\\ path", `\\\\.\\${full}`]];
    if (fs.existsSync(`\\\\${share}`)) {
      forms.push(["a share", `\\\\${share}`], ["a share by address", `\\\\${share.replace("localhost", "127.0.0.1")}`], ["a share with slashes", `//${share.replaceAll("\\", "/")}`], ["a \\\\?\\UNC\\ path", `\\\\?\\UNC\\${share}`]);
    } else skip("manifest spelled as a share", "the administrative share cannot be read");
    const planted = () => exists("esc/archive/m.json");
    const behind = (what, args, cwd = tmp) => {
      const r = spawnSync(bin, args, { cwd, encoding: "utf8", timeout: 60000 });
      // The pages in the linked folder are refused too, so look for the manifest by name.
      check(`manifest is refused behind a link inside --out: ${what}`, r.status === 1 && !planted() && /m\.json: [^\n]*link or junction/.test(r.stderr), r.status + r.stderr);
      fs.rmSync(at_tmp("esc/archive/m.json"), { force: true });
    };
    const source = at_tmp("esc/in");
    put("esc/plain/a.html", page());
    for (const [how, out] of forms) {
      const sep = out.startsWith("//") ? "/" : "\\";
      const below = (...parts) => [out, ...parts].join(sep);
      behind(`--manifest as ${how}`, ["--dir", source, "--out", full, "--manifest", below("reports", "m.json")]);
      behind(`--out and --manifest as ${how}`, ["--dir", source, "--out", out, "--manifest", below("reports", "m.json")]);
      behind(`--out as ${how}`, ["--dir", source, "--out", out, "--manifest", `${full}\\reports\\m.json`]);
      let r = run("--dir", source, "--out", full, "--manifest", below(`new ${forms.findIndex(f => f[0] === how)}`, "m.json"));
      check(`manifest as ${how} gets its missing folder below --out`, exists(`esc/out/new ${forms.findIndex(f => f[0] === how)}/m.json`), r.status + r.stderr);
      fs.rmSync(at_tmp("esc/out/plain.md"), { force: true });
      r = run("--dir", source, "--out", out, "--manifest", below("m.json"));
      check(`--out and --manifest as ${how} are written`, r.status === 1 && exists("esc/out/plain.md") && exists("esc/out/m.json"), r.status + r.stderr);
      fs.rmSync(at_tmp("esc/out/m.json"), { force: true });
      r = run("--dir", source, "--out", full, "--manifest", `${out.slice(0, -"\\out".length)}${sep}outside.json`);
      check(`manifest as ${how} outside --out is written as before`, exists("esc/outside.json") || out.startsWith("\\\\") || out.startsWith("//"), r.status + r.stderr);
      fs.rmSync(at_tmp("esc/outside.json"), { force: true });
    }
    // Names that end in a dot or a space are taken literally, and refused for one reason or another.
    for (const spelled of ["esc\\out\\x\\..\\reports/m.json", "esc\\out.\\reports\\m.json", "esc\\out \\reports\\m.json", "esc\\out\\reports.\\m.json", "esc\\out\\reports \\m.json"]) {
      const r = run("--dir", "esc/in", "--out", "esc/out", "--manifest", spelled);
      check(`manifest ${spelled} is refused`, r.status === 1 && !planted(), r.status + r.stderr);
    }
    for (const spelled of ["esc\\out\\.\\reports\\m.json", `${drive}esc\\out\\reports\\m.json`, `${rest}\\reports\\m.json`]) {
      behind(`--manifest ${spelled}`, ["--dir", "esc/in", "--out", "esc/out", "--manifest", spelled]);
    }
    behind("drive-relative, from inside --out", ["--dir", source, "--out", ".", "--manifest", `${drive}reports\\m.json`], full);
    for (const [out, manifest] of [[".", `${drive}m.json`], [`${drive}.`, `${drive}m.json`], [drive, "m.json"], [".", `${drive}.\\m.json`], [".", `${drive}new\\m.json`], [full, `${drive}m.json`]]) {
      fs.rmSync(at_tmp("esc/out/m.json"), { force: true });
      const r = spawnSync(bin, ["--dir", at_tmp("esc/plain"), "--out", out, "--manifest", manifest], { cwd: full, encoding: "utf8", timeout: 60000 });
      const made = manifest.includes("new") ? "esc/out/new/m.json" : "esc/out/m.json";
      check(`--out ${out} --manifest ${manifest} is written`, r.status === 0 && exists(made) && exists("esc/out/a.md"), r.status + r.stderr);
      fs.rmSync(at_tmp("esc/out/a.md"), { force: true });
    }
  }
  fs.mkdirSync(at_tmp("esc/real"));
  fs.symlinkSync(at_tmp("esc/real"), at_tmp("esc/named"), kind);
  r = run("--dir", "esc/in", "--out", "esc/named", "--manifest", "esc/named/run.json");
  check("--out itself may be a link", r.status === 0 && exists("esc/real/reports/survey.md") && exists("esc/real/run.json"), r.status + r.stderr);
  check("no guard or temporary file is left", ["esc/real", "esc/real/reports", "esc/out"].every(rel => temps(rel).length === 0));
  fs.mkdirSync(at_tmp("esc/file"));
  if (link("../archive/survey.md", "esc/file/plain.md", "file")) {
    r = run("--dir", "esc/in", "--out", "esc/file");
    check("linked file inside --out is refused", r.status === 1 && outside() === "survey.mdsentinel" && exists("esc/file/reports/survey.md"), r.status + r.stderr);
  } else skip("linked file inside --out", "cannot create symbolic links");

  // Swaps an output folder for a link and back every few milliseconds, while pages are written to it.
  const pages = 150;
  for (let i = 0; i < pages; i++) put(`swap/in/sub/${i}.html`, page());
  for (let i = 0; i < pages; i++) put(`swap/ext/${i}.md`, "sentinel");
  const swapper = `const fs = require("fs"); const kind = ${JSON.stringify(kind)}; let n = 0, stop = false;
    process.stdin.on("data", () => { stop = true; });
    const go = () => { for (let i = 0; i < 5; i++) { try { fs.renameSync("out/sub", "out/aside"); try { fs.symlinkSync(process.cwd() + "/ext", "out/sub", kind); n++; for (const end = performance.now() + 2; performance.now() < end;); fs.unlinkSync("out/sub"); } finally { fs.renameSync("out/aside", "out/sub"); } } catch {} } if (stop) { console.log(n); process.exit(); } setImmediate(go); }; go();`;
  let swaps = 0;
  let unreported = 0;
  for (let round = 0; round < 6; round++) {
    fs.rmSync(at_tmp("swap/out"), { recursive: true, force: true });
    fs.mkdirSync(at_tmp("swap/out/sub"), { recursive: true });
    const child = spawn(process.execPath, ["-e", swapper], { cwd: at_tmp("swap") });
    const count = new Promise(done => { let text = ""; child.stdout.on("data", x => { text += x; }); child.on("close", () => done(Number(text))); });
    await new Promise(done => setTimeout(done, 100));
    const ended = await new Promise(done => {
      const p = spawn(bin, ["--dir", "swap/in", "--out", "swap/out", "--manifest", `swap/${round}.json`, ...(round % 2 ? ["--no-clobber"] : [])], { cwd: tmp, timeout: 60000 });
      p.stderr.resume();
      p.on("close", done);
    });
    child.stdin.write("x");
    swaps += await count;
    const report = JSON.parse(read(`swap/${round}.json`));
    if (report.written.length + report.failed.length !== pages || (report.failed.length > 0) !== (ended === 1)) unreported += 1;
  }
  console.log(`swapped a folder for a link ${swaps} times`);
  check("the swap test swapped", swaps > 0);
  const hit = fs.readdirSync(at_tmp("swap/ext")).filter(name => !/^\d+\.md$/.test(name) || read(`swap/ext/${name}`) !== "sentinel");
  check("a folder swapped for a link never redirects a write", hit.length === 0, `${hit.length}: ${hit.slice(0, 5)}`);
  check("every page of a swapped folder is reported", unreported === 0, unreported);

  // A manifest that cannot be written is found before any page is.
  put("pre/in/story.html", page());
  put("pre/m.json", "old");
  r = run("--dir", "pre/in", "--out", "pre/out", "--manifest", "pre/m.json", "--no-clobber");
  check("existing manifest stops --no-clobber first", r.status === 1 && read("pre/m.json") === "old" && !exists("pre/out/story.md"), r.status + r.stderr);
  r = run("--dir", "pre/in", "--out", "pre/out", "--manifest", "pre/fresh.json", "--no-clobber");
  check("the retry with a fresh manifest succeeds", r.status === 0 && JSON.parse(read("pre/fresh.json")).written.length === 1, r.status + r.stderr);
  fs.mkdirSync(at_tmp("pre/folder"));
  for (const [what, manifest] of [["its folder does not exist", "pre/none/m.json"], ["it is a folder", "pre/folder"]]) {
    r = run("--dir", "pre/in", "--out", "pre/unmade", "--manifest", manifest);
    check(`a manifest that cannot be written stops the run first: ${what}`, r.status === 1 && r.stderr.includes(`${what}; nothing written`) && fs.readdirSync(at_tmp("pre/unmade")).length === 0, r.status + r.stderr);
  }
  put("cross/in/post.html", page());
  put("cross/in/nested/note.html", page());
  put("cross/file", "old");
  for (const [manifest, status] of [["cross/file/m.json", 1], ["OUT/file/m.json", 1], ["OUT/post.md/m.json", 2], ["OUT/nested", 2], ["OUT/nested/note.md/a/m.json", 2]]) {
    const out = `cross/out${status}${manifest.replace(/\W/g, "")}`;
    if (manifest === "OUT/file/m.json") put(`${out}/file`, "old");
    r = run("--dir", "cross/in", "--out", out, "--manifest", manifest.replace("OUT", out));
    check(`a manifest that crosses a file or an output stops the run first: ${manifest}`, r.status === status && r.stderr.includes(status === 1 ? "a file stands where its folder should be; nothing written" : "must not be a folder of the outputs") && !exists(`${out}/post.md`) && !exists(`${out}/nested`), r.status + r.stderr);
  }
  for (const manifest of ["cross/fine/nested/m.json", "cross/fine/nested2", "cross/fine/post.md.json"]) {
    r = run("--dir", "cross/in", "--out", "cross/fine", "--manifest", manifest);
    check(`a manifest may stand beside the outputs: ${manifest}`, r.status === 0 && JSON.parse(read(manifest)).written.length === 2, r.status + r.stderr);
  }
  for (const [out, manifest] of [["pre/new1/a/b", "pre/new1/m.json"], ["pre/new2", "pre/new2/logs/m.json"], ["pre/new3/a", at_tmp("pre/new3/m.json")]]) {
    r = run("--dir", "pre/in", "--out", out, "--manifest", manifest);
    check(`a manifest may stand in a folder that --out makes: ${out}`, r.status === 0 && exists(manifest.startsWith("pre/") ? manifest : "pre/new3/m.json"), r.status + r.stderr);
  }
  put("pre/list.html", "old list");
  r = run("--dir", "pre/in", "--out", "pre/out", "--manifest", "pre/list.html");
  check("a manifest may be named .html", r.status === 0 && JSON.parse(read("pre/list.html")).written.length === 1, r.status + r.stderr);
  put("pre/out/older.html", "older page");
  r = run("--dir", "pre/in", "--out", "pre/out", "--manifest", "pre/out/older.html");
  check("a manifest does not replace a page in --out", r.status === 2 && read("pre/out/older.html") === "older page", r.status + r.stderr);

  put("case/in/Daily.html", page("<p>first</p>"));
  put("case/in/daily.htm", page("<p>second</p>"));
  r = run("--dir", "case/in", "--out", "case/out", "--manifest", "case/run.json");
  {
    const files = fs.readdirSync(at_tmp("case/out")).sort().join();
    const report = JSON.parse(read("case/run.json"));
    if (exists("case/IN")) check("names merged by case are refused", r.status === 1 && files === "" && report.failed.length === 2, r.status + files);
    else check("names that differ by case are two files", r.status === 0 && files === "Daily.md,daily.md" && read("case/out/Daily.md").includes("first") && read("case/out/daily.md").includes("second"), r.status + files + r.stderr);
  }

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
  // --with-title puts the title before the body, the same for a file, stdin and --dir.
  put("title/in/a.html", page());
  put("title/in/none.html", page().replace(/<title>.*<\/title>/, ""));
  for (const [format, ext, mark] of [["md", "md", "# "], ["text", "txt", ""]]) {
    const args = ["--format", format];
    const plain = run("title/in/a.html", ...args).stdout;
    const want = `${mark}A page about words\n\n${plain}`;
    const file = run("title/in/a.html", ...args, "--with-title");
    check(`--with-title ${format} file`, file.status === 0 && plain.startsWith("This sentence") && file.stdout === want, file.stdout.slice(0, 80));
    const piped = spawnSync(bin, [...args, "--with-title"], { cwd: tmp, encoding: "utf8", input: page() });
    check(`--with-title ${format} stdin`, piped.status === 0 && piped.stdout === want, piped.stdout.slice(0, 80));
    const dir = run("--dir", "title/in", "--out", `title/${format}`, ...args, "--with-title");
    check(`--with-title ${format} --dir`, dir.status === 0 && read(`title/${format}/a.${ext}`) === want, dir.stderr);
    const none = run("title/in/none.html", ...args);
    const untitled = run("title/in/none.html", ...args, "--with-title");
    check(`--with-title ${format} without a title`, untitled.status === 0 && untitled.stdout === none.stdout, untitled.stdout.slice(0, 80));
  }
  // The body flags are refused, before any output, where they would have no effect.
  for (const [want, ...args] of [
    ["--max-chars needs a value", "--max-chars"],
    ["--max-chars needs a value", "--max-chars", ""],
    ...["x", "-1", "1.5", "99999999999999999999"].map(n => [`--max-chars needs a non-negative integer, got '${n}'`, "--max-chars", n]),
    ...["--with-title", "--outline", "--no-links"].map(f => [`${f} takes no value`, `${f}=1`]),
    ...["json", "html"].flatMap(f => [["--with-title"], ["--max-chars", "9"]].map(a => ["--with-title and --max-chars need --format md or text", ...a, "--format", f])),
    ...["text", "json", "html"].map(f => ["--outline needs --format md", "--outline", "--format", f]),
    ...["text", "html"].map(f => ["--no-links needs --format md or json", "--no-links", "--format", f]),
    ...["--metadata-only", "--check"].flatMap(m => [["--with-title"], ["--max-chars", "9"], ["--outline"], ["--no-links"]].map(a => ["need an article body", ...a, m])),
  ]) {
    const r = run("title/in/a.html", ...args);
    check(`refused: ${args.join(" ")}`, r.status === 2 && r.stdout === "" && r.stderr.includes(want), `${r.status} ${r.stderr}`);
  }
  // Input that is clearly not HTML is named; --strict refuses it and --compat takes it as before.
  put("plain/in/notes.html", "# Title\n\nSome *text*\n");
  put("plain/in/data.html", '{"a":[1,2],"_key":"<p>val</p>"}');
  put("plain/in/page.html", `<!-- # note -->\n${page("<pre># Title\n\n**x**</pre>")}`);
  put("plain/in/bom.html", `\uFEFF${page()}`);
  put("plain/in/fragment.html", `Intro\n# one\n- two\n**three**\n<p>${words}</p>`);
  put("plain/in/xhtml.html", `<?xml version="1.0"?>\n${page()}`);
  put("plain/in/svg.html", `<svg><title>x</title></svg>\n# Title\n${page()}`);
  for (const [name, kind] of [["notes", "Markdown or plain text"], ["data", "JSON"]]) {
    const file = `plain/in/${name}.html`;
    const compat = run(file, "--compat");
    check(`${name}: --compat does not judge the input`, compat.status === 0 && compat.stderr === "", compat.stderr);
    const plain = run(file);
    check(`${name}: warned, output unchanged`, plain.status === 0 && plain.stdout !== "" && plain.stdout === compat.stdout && plain.stderr.startsWith(`bleedability: warning: ${file} looks like ${kind}, not HTML`), plain.stderr);
    const strict = run(file, "--strict");
    check(`${name}: refused by --strict`, strict.status === 1 && strict.stdout === "" && strict.stderr.includes(`${file} looks like ${kind}, not HTML`), `${strict.status} ${strict.stderr}`);
    const piped = spawnSync(bin, ["--strict"], { cwd: tmp, encoding: "utf8", input: read(file) });
    check(`${name}: refused from stdin`, piped.status === 1 && piped.stdout === "" && piped.stderr.includes("stdin looks like"), piped.stderr);
  }
  for (const name of ["page", "bom", "fragment", "xhtml", "svg"]) {
    const r = run(`plain/in/${name}.html`);
    check(`${name}: taken as HTML`, r.status === 0 && r.stderr === "", r.stderr);
  }
  {
    const r = run("--dir", "plain/in", "--out", "plain/out", "--strict");
    check("--dir --strict leaves out what is not HTML", r.status === 1 && !exists("plain/out/notes.md") && !exists("plain/out/data.md") && exists("plain/out/bom.md") && (r.stderr.match(/looks like/g) ?? []).length === 2, r.stderr);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
for (const f of failures) console.error(`FAIL ${f}`);
console.log(`${passed} passed, ${failures.length} failed, ${skipped} skipped`);
process.exit(failures.length ? 1 : 0);
