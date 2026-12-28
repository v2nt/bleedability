// node tests/scale/selftest.mjs --bin EXE
// Every check must accept the real output of a small page and catch the same output broken on purpose.
import { execFileSync } from "node:child_process";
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
const words = (t) => C.checkWords({ ...j, textContent: t }, t, c, page, doc);
const cat = "![A cat](https://example.org/a.png)";
const broken = [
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
  ["nolinks:", C.checkNoLinks(s.md)], ["nolinks:", C.checkNoLinks(cat)], ["text:words not in", words(s.text.replace("ordinary paragraph", "ordinaryparagraph"))], ["text:decoding", words(`${s.text}\uFFFD`)],
  ["guard:default shorter", quality((k) => (k.textContent = "This ordinary"))], ["guard:default longer", quality((k) => (k.textContent += " menu".repeat(40)))], ["suspect:no title", quality((k) => (k.title = null))], ["suspect:mostly links", quality((k) => (k.content = `<p>${"<a href=x>one two</a> ".repeat(80)}</p>`))],
  ["suspect:code language", quality((k) => (k.markdown = k.markdown.replace("```js", "```")))],
  ["compat:textContent", reference(page, url, { ...c, textContent: `${c.textContent}x` }, check).out], ["compat:html", reference(page, url, { ...c, content: c.content.replace("<h2>", "<h3>") }, check).out], ["compat:check", reference(page, url, c, check === "true\n" ? "false" : "true").out], ["compat:presence", reference(page, url, { ...c, ok: false }, check).out],
];
let bad = 0;
for (const [name, f] of Object.entries(good)) if (f.length) { bad++; console.log(`FALSE ALARM ${name}: ${JSON.stringify(f)}`); }
for (const [sig, f] of broken) if (!f.some(([k]) => k.startsWith(sig))) { bad++; console.log(`MISSED ${sig}: got ${JSON.stringify(f).slice(0, 200)}`); }
console.log(`${Object.keys(good).length} accepted outputs, ${broken.length} broken outputs, ${bad} problems`);
process.exit(bad ? 1 : 0);
