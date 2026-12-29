// node tests/scale/selftest.mjs --bin EXE
// Every check must accept the real output of a small page and catch the same output broken on purpose.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as C from "./checks.mjs";
import { reference } from "./reference.mjs";
const bin = process.argv[process.argv.indexOf("--bin") + 1], url = "https://example.org/";
const prose = "<p>This ordinary paragraph gives the extractor, which wants prose, enough text to keep the article, and it goes on for a while. </p>".repeat(4);
const page = `<html lang="en"><head><title>A page for the checks themselves</title></head><body><nav><a href="/n">Menu</a></nav><article>${prose}<h2>Second <a href="/y">part</a> 😀</h2>
<ol><li>one</li><li><h3>two</h3></li><li>three</li><li>four</li><li>five</li><li>six</li></ol><p>See <a href="/x">a link</a> and <img src="/a.png" alt="A cat">.</p>
<table><tr><th>a</th><th>b</th></tr><tr><td>1|2</td><td>3</td></tr></table><pre><code class="language-js">let a = 1 &lt; 2\nlet b</code></pre>${prose}</article></body></html>`;
const run = (...flags) => execFileSync(bin, ["--url", url, ...flags], { input: page, encoding: "utf8" });
const s = { json: run("--format", "json"), md: run(), html: run("--format", "html"), text: run("--format", "text"), outline: run("--outline"), nolinks: run("--no-links"), max: run("--max-chars", "700") };
const j = JSON.parse(s.json), meta = JSON.parse(run("--metadata-only")), c = JSON.parse(run("--compat", "--format", "json")), check = run("--compat", "--check");
const doc = C.parse5.parse(page), root = C.fragment(s.html);
const html = (add) => C.checkHtml(s.html.replace("</article>", `${add}</article>`)).out;
const md = (f) => C.checkMarkdown(f(s.md), s.text, root);
const json = (f) => { const k = structuredClone(j); f(k); return C.checkJson(k, meta, s); };
const quality = (f) => { const k = structuredClone(j); f(k); return C.checkQuality(k, c, doc, page.length).out; };
const good = { json: json(() => {}), html: html(""), md: md((m) => m), outline: C.checkOutline(s.outline, s.md), max: C.checkMax(s.max, s.md, 700), nolinks: C.checkNoLinks(s.nolinks), words: C.checkWords(j, s.text, c, page, doc), quality: quality(() => {}), oracle: reference(page, url, c, check).out };
// What the checks once took for faults. Each is right as it stands.
const about = (m, t, h) => C.checkMarkdown(m, t, C.fragment(h)), long = "word ".repeat(60).trim();
const cutAt = (shown, n, whole, limit) => C.checkMax(`${shown}\n\n[Cut: the first ${n} of 9999 characters are shown.]\n`, whole, limit);
const urlTooLong = "https://example.org/" + "x".repeat(320);
Object.assign(good, {
  "short link label": C.checkMax("First link\n", `[First link](${urlTooLong})`, 60),
  "linked image": cutAt("A view", 6, `[![A view](${urlTooLong})](${urlTooLong})`, 300),
  "text after empty image": cutAt("Page title", 10, `![](${urlTooLong})\n\n---\n\n## Page title`, 300),
  "raised heading": about("## The 1^er *day*[^1]\n\n[^1]: Note", "The 1er day[1]\n\n[1]: Note", "<h2>The 1<sup>er</sup> <i>day</i><sup>1</sup></h2>"),
  "heading in a listing": about("```\nTitle\n```", "Title", "<pre><h3>Title</h3></pre>"),
  "listing in a cell": about("| A | B |\n| --- | --- |\n| `x = 1` | y |", "A\tB\nx = 1\ty", "<table><tr><th>A</th><th>B</th></tr><tr><td><pre>x = 1</pre></td><td>y</td></tr></table>"),
  "video fallback": about("[video](https://e.example/v.mp4)", "", "<video src='https://e.example/v.mp4'><a href='https://e.example/w'>Get it</a><img src='https://e.example/p.png'></video>"),
  "drawn link": about("Text", "Text", "<p>Text<a href='https://e.example/w'><svg><text>iD</text></svg></a></p>"),
  "list of lists": about("- one\n- two", "- one\n- two", `<ul>${"<li><ul><li>one</li><li>two</li></ul></li>".repeat(1)}${"<li><svg><text>x</text></svg></li>".repeat(5)}</ul>`),
  "small data image": about(`![](data:image/png;base64,${"iVBOR".repeat(100)})`, "", "<p></p>"),
  "escaped alt": about("![a \\* b](https://e.example/p.png)", "[image: a * b]", "<img src='https://e.example/p.png' alt='a * b'>"),
  "closed emphasis": cutAt(`**${long}**`, long.length + 2, `**${long} more** end`, 400),
  "long block": cutAt(`One\n\n${long}`, long.length + 5, `One\n\n${long} more words`, 400),
  "written character": C.checkWords({ textContent: "a \uFFFD b" }, "a b 1^er", { content: "" }, "<p>a &#65533; b 1<sup>er</sup></p>", C.parse5.parse("<p>a b 1<sup>er</sup></p>")),
});
// A page of names with underscores, raised and lowered text: [output, page].
const marked = (t, h) => C.checkWords({ textContent: t }, t, { content: "" }, h, C.parse5.parse(h));
const names = "<p>period_id __init__ m<sup>2</sup> H<sub>2</sub>O x<sub>max</sub> a<img alt='shot_one_2.png'></p>";
good["underscores and marks"] = marked("period_id __init__ m^2 H_2O x_max a [image: shot_one_2.png]", names);
const words = (t) => C.checkWords({ ...j, textContent: t }, t, c, page, doc);
const cat = "![A cat](https://example.org/a.png)";
const broken = [
  ["max:not a prefix", cutAt("Other", 5, `[First](${urlTooLong})\n\nOther`, 300)],
  ["max:no note but different", C.checkMax("First", `[First link](${urlTooLong})`, 60)],
  ["json:length", json((k) => k.length++)], ["json:keys", json((k) => delete k.dir)], ["json:type", json((k) => (k.title = 5))], ["json:ok flag", json((k) => (k.ok = false))],
  ["json:reading time", json((k) => (k.readingTimeMin = 0))], ["json:metadata-only differs", json((k) => (k.title += "x"))], ["json:markdown differs", json((k) => (k.markdown += "x"))],
  ["html:<script>", html("<script>1</script>")], ["html:event handler", html("<b onclick=x>b</b>")], ["html:unsafe href", html("<a href=' java&#10;script:x'>b</a>")], ["html:unsafe href data", html("<a href='data:text/html,x'>b</a>")],
  ["html:srcdoc", html("<iframe srcdoc=x></iframe>")], ["html:iframe", html("<iframe src='https://a.example/'></iframe>")], ["html:<embed>", html("<embed src='https://a.example/'>")], ["html:unsafe xlink", html("<svg><a xlink:href='javascript:x'>b</a></svg>")],
  ["md:raw HTML (markdown-it)", md((m) => `${m}\n<b>x</b>`)], ["md:raw HTML (marked)", md((m) => `${m}\n<b>x</b>`)], ["md:unsafe link", md((m) => `${m}[x](javascript:1)`)], ["md:fence not closed", md((m) => m.replace(/\n```\n/, "\n"))],
  ["md:table columns", md((m) => m.replace("| 1\\|2 | 3 |", "| 1|2 | 3 |"))], ["md:words differ", md((m) => m.replaceAll("prose", ""))], ["md:link lost", md((m) => m.replace("[a link](https://example.org/x)", "a link"))],
  ["md:image lost", md((m) => m.replace(cat, "A cat"))], ["md:pre text changed", md((m) => m.replace("1 < 2", "1"))], ["md:pre not a code block", md((m) => m.replaceAll("```js", "").replaceAll("```", ""))], ["md:heading not", md((m) => m.replace("## Second", "Second"))],
  ["md:list items lost", C.checkMarkdown("one\n\ntwo", "one two", C.fragment(`<ul>${"<li>one</li>".repeat(6)}</ul>`))], ["md:large data image", md((m) => `${m}![](data:image/png;base64,${"iVBOR".repeat(300)})`)], ["md:long unbroken token", md((m) => `${m}${"iVBOR".repeat(100)}`)],
  ["outline:offset", C.checkOutline(s.outline.replace(/^(\d+): ##/m, (_, n) => `${+n + 1}: ##`), s.md)], ["outline:heading count", C.checkOutline(s.outline.replace(/^\d+: - ?.*|\d+: ###.*\n/m, ""), s.md)],
  ["max:too long", C.checkMax(s.max, s.md, 300)], ["max:not a prefix", C.checkMax(`X${s.max}`, s.md, 800)], ["max:cut inside", C.checkMax(s.max.replace(/.{5}\n\n\[Cut/s, "\n\n[Cut"), s.md, 800)], ["max:fence", C.checkMax(`${s.md.slice(0, s.md.indexOf("let b"))}\n\n[Cut: the first 9 of 99 characters are shown.]`, s.md, 9000)],
  ["nolinks:", C.checkNoLinks(s.md)], ["nolinks:", C.checkNoLinks(cat)], ["text:words not in", words(s.text.replace("ordinary paragraph", "ordinaryparagraph"))], ["text:words not in", marked("periodid", names)], ["text:words not in", marked("a [image: shotone2.png]", names)],
  ["text:words not in", marked("period_idinit", names)], ["text:words not in", marked("alpha_betagamma", "<p>alpha_beta<i>/</i>gamma</p>")], ["text:decoding", words(`${s.text}\uFFFD`)],
  ["guard:default shorter", quality((k) => (k.textContent = "This ordinary"))], ["guard:default longer", quality((k) => (k.textContent += " menu".repeat(40)))], ["suspect:no title", quality((k) => (k.title = null))], ["suspect:mostly links", quality((k) => (k.content = `<p>${"<a href=x>one two</a> ".repeat(80)}</p>`))],
  ["suspect:code language", quality((k) => (k.markdown = k.markdown.replace("```js", "```")))],
  ["compat:textContent", reference(page, url, { ...c, textContent: `${c.textContent}x` }, check).out], ["compat:html", reference(page, url, { ...c, content: c.content.replace("<h2>", "<h3>") }, check).out], ["compat:check", reference(page, url, c, check === "true\n" ? "false" : "true").out], ["compat:presence", reference(page, url, { ...c, ok: false }, check).out],
];
let bad = 0;
for (const [name, f] of Object.entries(good)) if (f.length) { bad++; console.log(`FALSE ALARM ${name}: ${JSON.stringify(f)}`); }
for (const [sig, f] of broken) if (!f.some(([k]) => k.startsWith(sig))) { bad++; console.log(`MISSED ${sig}: got ${JSON.stringify(f).slice(0, 200)}`); }
// The runner and the report, on a corpus of four small pages.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bleed-selftest-")), out = path.join(dir, "runs", "a"), at = (f) => fileURLToPath(new URL(f, import.meta.url));
let steps = 0;
try {
  const rows = [1, 2, 3, 4].map((n) => ({ id: `000000${n}`, url: `${url}${n}`, file: `${n}.html`, sizeClass: "<5KB", bytes: page.length }));
  const put = (n, text) => fs.writeFileSync(path.join(dir, `${n}.html`), text), save = () => fs.writeFileSync(path.join(dir, "manifest.jsonl"), rows.map((r) => `${JSON.stringify(r)}\n`).join(""));
  const go = (...more) => { const r = spawnSync(process.execPath, [at("run.mjs"), "--corpus", dir, "--bin", bin, "--out", out, "--oracle", "0", "--workers", "1", ...more], { encoding: "utf8" }); return `${r.status} ${r.stdout}${r.stderr}`; };
  const results = () => fs.readFileSync(path.join(out, "results.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).sort((a, b) => a.id - b.id);
  const report = () => execFileSync(process.execPath, [at("report.mjs"), "--out", out], { encoding: "utf8" });
  const step = (name, got, ...want) => { steps++; for (const w of want) if (!got.includes(w)) { bad++; console.log(`RUNNER ${name}: no "${w}" in ${got.slice(0, 400)}`); } };
  const urls = () => results().map((r) => `${r.id.slice(-1)}=${r.url.slice(url.length)}${r.excluded ?? ""}`).join();
  for (const n of [1, 2, 3, 4]) put(n, page);
  save();
  step("first run", go(), "0 ", "finished: 4 pages now, 4 in all");
  step("nothing changed", go(), "finished: 0 pages now, 4 in all");
  rows[0].url += "new"; put(2, page.replace("Second", "Other")); save();
  step("new URL, new bytes", go(), "2 earlier results dropped", "finished: 2 pages now, 4 in all");
  step("one line for each page", urls(), "1=1new,2=2,3=3,4=4");
  step("other limit", go("--limit", "2"), "2 ", "other settings");
  step("other pages", go("--only", rows[0].id), "2 ", "other settings");
  fs.rmSync(path.join(dir, "3.html"));
  step("missing file", go(), "3 ", "cannot be read (ENOENT)");
  step("still missing", go(), "3 ", "cannot be read (ENOENT)");
  step("no workers", go("--workers", "0"), "2 ", "--workers must be 1 or more");
  step("missing file in the report", report(), "3 pages run; not run: 0 removed by the virus scanner, 1 missing files, 0 unreadable");
  put(3, page);
  step("file is back", go(), "finished: 1 pages now, 4 in all");
  step("no old ENOENT", urls(), "1=1new,2=2,3=3,4=4");
  rows[2].excluded = "missing"; rows[3].excluded = "Trojan:Test/Name"; save();
  step("excluded pages leave the results", go() + urls(), "finished: 0 pages now, 2 in all", "1=1new,2=2");
  step("reasons in the report", report(), "2 pages run; not run: 1 removed by the virus scanner, 1 missing files, 0 unreadable", "1 Trojan:Test/Name");
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(`${steps} steps of the runner and the report`);
console.log(`${Object.keys(good).length} accepted outputs, ${broken.length} broken outputs, ${bad} problems`);
process.exit(bad ? 1 : 0);
