// Robustness and sanitizer tests: node tests/hostile/hostile.mjs --bin EXE
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const { JSDOM } = createRequire(new URL("../oracle/package.json", import.meta.url))("jsdom");
const bi = process.argv.indexOf("--bin");
if (bi < 0) { console.error("usage: hostile.mjs --bin EXE"); process.exit(2); }
const BIN = path.resolve(process.argv[bi + 1]);
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "bleed-hostile-"));
const LIMIT = 20000;

function run(args, input, { closeStdout = false } = {}) {
  return new Promise((done) => {
    const t = Date.now();
    const p = spawn(BIN, args, { cwd: TMP });
    const out = [], err = [];
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; p.kill("SIGKILL"); }, LIMIT);
    if (closeStdout) p.stdout.destroy(); else p.stdout.on("data", (d) => out.push(d));
    p.stderr.on("data", (d) => err.push(d));
    p.stdin.on("error", () => {});
    p.stdin.end(input ?? "");
    p.on("close", (code, signal) => {
      clearTimeout(timer);
      done({ code, signal, timedOut, ms: Date.now() - t, out: Buffer.concat(out).toString("utf8"), err: Buffer.concat(err).toString("utf8") });
    });
  });
}
function check(cond, msg) { if (!cond) throw new Error(msg); }
function status(r, code = 0) {
  check(!r.timedOut, `timeout ${LIMIT}ms`);
  check(r.code === code, `exit ${r.code ?? r.signal}, want ${code}: ${r.err.slice(0, 120)}`);
}

const cases = [];
const add = (name, fn) => cases.push({ name, fn });
const P = "<p>The quick brown fox jumps over the lazy dog, and keeps running through the long meadow until evening comes. </p>";
const REAL = P.repeat(12);
const doc = (x, head = "") => `<!doctype html><html><head><title>Real title</title>${head}</head><body><article><h1>Real title</h1>${REAL}${x}${REAL}</article></body></html>`;
// A stress case: exit 0 (or `code`), JSON parses when asked for.
function stress(name, input, format = "json", extra = []) {
  add(name, async () => {
    const r = await run(["--format", format, ...extra], typeof input === "function" ? input() : input);
    status(r);
    if (format === "json") JSON.parse(r.out);
    return r.ms;
  });
}

const N = 50000;
const deep = (open, close) => doc(open.repeat(N) + "deep real text, with commas, here" + close.repeat(N));
for (const t of ["div", "b", "a", "p", "blockquote", "span", "font", "svg", "x-unknown"])
  stress(`deep-${t}`, () => deep(`<${t}>`, `</${t}>`));
stress("deep-ul-li", () => deep("<ul><li>", "</li></ul>"));
stress("long-title-headings", () => "<title>" + "w ".repeat(120000) + "</title>" + "<h2>q</h2>".repeat(120000));
stress("deep-table", () => deep("<table><tr><td>", "</td></tr></table>"));
// Nested candidates: whatever is measured per block must not walk all blocks inside it again.
stress("deep-table-captions", () => deep("<table><caption></caption><tr><td>", "</td></tr></table>"));
stress("deep-table-fragment-links", () => deep("<table><tr><td><a href=#x>ab</a>", "</td></tr></table>"));
stress("deep-section-images", () => deep("<section><p><img src=a.png></p>", "</section>"));
stress("deep-fieldset-inputs", () => deep("<section><fieldset><input>x, y", "</fieldset></section>"));
stress("deep-list-wide-end", () => doc("<table><tr><td>".repeat(3000) + "<ul><li>a</li></ul>".repeat(20000) + "</td></tr></table>".repeat(3000)));
stress("deep-div-blank", () => doc("<div>".repeat(N) + "</div>".repeat(N)));
// The entries of a list are compared by class: a huge class on one must not be read again for every other.
add("list-big-class", async () => {
  const r = await run(["--format", "html"], doc(`<div><div class="${"x ".repeat(4e5)}"><a href="/0">The first entry</a> of a list</div>` + `<div class="x"><a href="/1">Another entry</a> of it</div>`.repeat(8000) + "</div>"));
  status(r);
  check(r.ms < 5000, `a list with a big class took ${r.ms}ms`);
  return r.ms;
});
// Runs after the others, with the machine to itself.
const alone = { name: "deep-table-cost", fn: async () => {
  // Compared with as many tables side by side, so the limit does not depend on the machine.
  const best = async (page) => {
    const times = [];
    for (let i = 0; i < 3; i++) {
      const r = await run(["--format", "html"], page);
      status(r);
      times.push(r.ms);
    }
    return Math.min(...times);
  };
  const nested = await best(doc("<table><tr><td>".repeat(N) + "deep, text" + "</td></tr></table>".repeat(N)));
  const flat = await best(doc("<table><tr><td>a, b</td></tr></table>".repeat(N)));
  check(nested < flat * 3, `nested ${nested}ms, side by side ${flat}ms`);
  return nested;
} };
// Names are never cut, so nothing may copy or compare one per token: 5 MB name x 300,000 tokens would time out.
const long = (n) => "x-" + "a".repeat(n);
stress("long-name-around-many", () => doc(`<${long(5e6)}>` + "a<br>".repeat(300000) + `</${long(5e6)}>`));
stress("long-names-nested", () => doc(Array.from({ length: 5000 }, (_, i) => `<${long(1000)}${i}>`).join("") + "text"));
stress("long-name-ends-that-miss", () => doc(`<${long(1000)}b>`.repeat(600) + "text" + `</${long(1000)}c>`.repeat(10000)));
stress("long-svg-name-ends-that-miss", () => doc("<svg>" + `<${long(1000)}b>`.repeat(500) + "text" + `</${long(1000)}c>`.repeat(10000)));
stress("unknown-100k", () => doc("<zz>".repeat(100000) + "text"));
for (const f of ["md", "html", "text"]) stress(`deep-div-${f}`, () => deep("<div>", "</div>"), f);
stress("attrs-100k", () => doc(`<div ${Array.from({ length: 1e5 }, (_, i) => `a${i}=1`).join(" ")}>x</div>`));
stress("classes-100k", () => doc(`<div class="${Array.from({ length: 1e5 }, (_, i) => "c" + i).join(" ")}">${P}</div>`));
stress("siblings-200k", () => doc("<span>x</span>".repeat(2e5)));
stress("siblings-p-200k", () => doc("<p>x, y</p>".repeat(2e5)));
stress("br-200k", () => doc("<br>".repeat(2e5)));
stress("normal-10mb", () => doc(P.repeat(Math.ceil(1e7 / P.length))));
for (const [n, s] of [["lt", "<"], ["amp", "&"], ["comment", "<!--"], ["ahref", "<a href="], ["dq", '"'], ["sq", "'"], ["ltp", "</"], ["attrq", '<p a="']])
  stress(`10mb-${n}`, () => doc(s.repeat(Math.ceil(1e7 / s.length))));
for (const t of ["script", "style", "!--", "title", "textarea"])
  stress(`unclosed-${t}`, doc("") .replace("</article></body></html>", "") + (t === "!--" ? "<!-- " : `<${t}>`) + "tail ".repeat(1000));
stress("entities", doc("&;&#;&#x;&#xFFFFFFFFFF;&#99999999999;&#0;&#xD800;&amp&lt&notanentity;&".repeat(5000)));
stress("nul-bad-utf8", Buffer.concat([Buffer.from(doc("")), Buffer.from([0, 0xff, 0xfe, 0xc0, 0x80, 0xed, 0xa0, 0x80, 0xf4, 0x90, 0x80, 0x80, 0xe2])]));
stress("utf16le", Buffer.from("\ufeff" + doc(""), "utf16le"));
stress("utf16be", Buffer.from("\ufeff" + doc(""), "utf16le").swap16());
stress("utf16-bom-only", Buffer.from([0xff, 0xfe, 0x41]));
stress("empty", "");
stress("whitespace", " \r\n\t ".repeat(1000));
for (const f of ["md", "html", "text"]) stress(`empty-${f}`, "", f);
stress("jsonld-huge", doc("", `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","name":"${"n".repeat(3e6)}","x":[${"1,".repeat(1e6)}1]}</script>`));
stress("jsonld-deep", doc("", `<script type="application/ld+json">${"[".repeat(1e5)}${"]".repeat(1e5)}</script>`));
stress("jsonld-deep-obj", doc("", `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","a":${'{"a":'.repeat(1e5)}1${"}".repeat(1e5)}}</script>`));
stress("retries-deep", () => `<body>${'<div class="comment sidebar" style="">'.repeat(5000)}<p>a, b, c</p>${"</div>".repeat(5000)}</body>`);
stress("retries-wide", () => `<body>${'<div class="comment"><p class="hidden">a, b</p></div>'.repeat(30000)}</body>`);
stress("long-line", doc("<p>" + "word,".repeat(1e6) + "x".repeat(2e6) + "</p>"));
// A cut far into one long run: each byte must be read once.
for (const [n, s] of [["letter", "a"], ["dash", "-"], ["tilde", "~"], ["star", "*"], ["tick", "`"], ["dollar", "$"], ["bracket", "["], ["escape", "\\"]]) {
  stress(`cut-one-${n}`, () => doc(`<p>${s.repeat(1e6)}</p>`), "md", ["--max-chars", "900000"]);
}
stress("many-links", doc('<a href="rel/path">l</a> '.repeat(1e5)), "md", ["--url", "https://example.com/a/b"]);
stress("teaser-pictures", doc(P + '<div><ul><li><a href="x">' + '<img src="b.jpg">'.repeat(6e4) + "</a></li></ul>" + '<a href="x"><img width="9" src="a.jpg"></a><p>'.repeat(6e4) + "</div>"));
// Two edit links in one heading used to crash default mode.
stress("edit-links", () => doc(`<h2>T<span>[<a href="?action=edit">e</a> | <a href="?action=edit">f</a>]</span></h2>${P}`.repeat(20000)));
// Pages aimed at the default-mode rules, each of which must stay linear.
stress("captions", () => doc(Array.from({ length: 20000 }, (_, i) => `<div class="caption"><img src="${i}.jpg">${P}${i}</div>`).join("")));
stress("break-comments", () => doc("<p>x" + "<br><!-- x -->".repeat(80000) + "</p>"));
stress("font-list", () => "<ul><li>" + "<font>".repeat(20000) + REAL + "</li></ul>");
stress("post-footers", () => doc('<div class="post-footer">'.repeat(20000) + "by Ann Lee" + "</div>".repeat(20000)));
stress("widgets", () => `<article>${P.repeat(8)}${'<div class="widget">'.repeat(480)}${"<b>word </b>".repeat(200000)}${"</div>".repeat(480)}</article>`);
stress("discussions", () => doc(`<h3>9 Comments</h3><div class="slideshow">${P}</div>`.repeat(20000)));
stress("md-nasty", () => doc("<p>" + "* _ ` [ ] ( ) # \\ ".repeat(1e5) + "</p><pre>" + "```".repeat(1e5) + "</pre>"), "md");

// Sanitizer.
const J = "javascript:alert(1)";
const urls = [J, "JaVaScRiPt:alert(1)", "  javascript:alert(1)", "java\tscript:alert(1)", "java\nscript:alert(1)", "java&#13;script:alert(1)", "&#1;javascript:alert(1)", "&#x6A;avascript:alert(1)", "javascript&colon;alert(1)", "java&Tab;script:alert(1)", "vbscript:msgbox(1)", "data:text/html,<script>alert(1)</script>", "data:text/html;base64,PHNjcmlwdD4=", "data:image/svg+xml,<svg onload=alert(1)>", "data:application/xhtml+xml,<x/>", "DATA:TEXT/XML,<x/>"];
const payloads = [
  ...urls.map((u) => `<p>Link text <a href="${u.replace(/"/g, "&quot;")}">click, here</a> and <img src="${u}"> end.</p>`),
  ...["iframe src", "frame src", "embed src", "object data", "form action", "button formaction", "input formaction", "video poster", "video src", "source src", "table background", "blockquote cite", "a xlink:href", "area href", "link href"].map((s) => { const [t, a] = s.split(" "); return `<p>t <${t} ${a}="${J}">x</${t}> u</p>`; }),
  `<img src=x onerror=alert(1)><p onclick="a()" ONMOUSEOVER=b() on\u0001load=c()>p</p><body onload=alert(1)><div/onfocus=alert(1) tabindex=1>d</div>`,
  `<svg onload=alert(1)><script>alert(1)</script><a xlink:href="${J}"><text>t</text></a><a><animate attributeName="href" values="${J}"/><set attributeName="href" to="${J}"/>t</a><use href="data:image/svg+xml,<svg id='x' onload='alert(1)'/>#x"/><foreignObject><img src=x onerror=alert(1)></foreignObject></svg>`,
  `<math><mtext><table><mglyph><style><img src=x onerror=alert(1)></style></mglyph></table></mtext></math><math href="${J}">m</math>`,
  `<iframe srcdoc="<script>alert(1)</script>"></iframe><iframe src="https://www.youtube.com/embed/x" srcdoc="<script>alert(1)</script>" onload=a()></iframe>`,
  `<img srcset="${J} 1x, data:text/html,x 2x" src="a.png"><picture><source srcset="${J}"></picture>`,
  `<noscript><p title="</noscript><img src=x onerror=alert(1)>">n</p></noscript>`,
  `<title><a title="</title><img src=x onerror=alert(1)>"></title><textarea><a title="</textarea><img src=x onerror=alert(1)>"></textarea>`,
  `<style><a title="</style><img src=x onerror=alert(1)>"></style><template><img src=x onerror=alert(1)></template>`,
  `<xmp><img src=x onerror=alert(1)></xmp><noembed><img src=x onerror=alert(1)></noembed><noframes><img src=x onerror=alert(1)></noframes><plaintext><img src=x onerror=alert(1)>`,
  `<svg></p><style><a id="</style><img src=1 onerror=alert(1)>"></svg><math><style><img src=x onerror=alert(1)></style></math>`,
  `<svg><style>&lt;img src=x onerror=alert(1)&gt;</style></svg><svg><![CDATA[<img src=x onerror=alert(1)>]]></svg><!--><img src=x onerror=alert(1)>-->`,
  `<form><math><mtext></form><form><mglyph><svg><mtext><textarea><path id="</textarea><img onerror=alert(1) src=1>">`,
  `<meta http-equiv="refresh" content="0;url=${J}"><base href="${J}"><link rel="import" href="data:text/html,x">`,
  `<p a"b=1 'c=2 <d=3 =e=4 f\`g=5 on:x=1 x/onclick=alert(1)>p</p><a"onclick=alert(1)>q</a><img<script>x</script>>`,
  `<isindex action="${J}"><applet code="x"></applet><marquee onstart=alert(1)>m</marquee><details open ontoggle=alert(1)>d</details>`,
  `<p>&lt;script&gt;alert(1)&lt;/script&gt; &lt;img src=x onerror=alert(1)&gt; [x](${J}) &lt;${J}&gt;</p><pre>\`\`\`\n&lt;script&gt;1&lt;/script&gt;</pre><code>\`&lt;script&gt;\`</code><img alt="&lt;script&gt;" src="a.png"><a href="a.html" title='"><script>'>]( ${J})</a>`,
  `<h2>&lt;img src=x onerror=alert(1)&gt;</h2><table><tr><th>&lt;script&gt;</th></tr><tr><td>&lt;iframe&gt;</td></tr></table><a href="http://a/) <script>alert(1)</script>">l</a><a href="http://a/x)[y](${J}">m</a>`,
];

const badUrl = (v) => {
  const s = v.replace(/[\u0000-\u0020]/g, "").toLowerCase();
  return /^(javascript|vbscript):/.test(s) || (s.startsWith("data:") && !/^data:image\/(png|jpe?g|gif|webp|avif|bmp)/.test(s));
};
function audit(html) {
  const bad = [];
  const walk = (root) => {
    for (const el of root.querySelectorAll("*")) {
      const tag = el.localName.toLowerCase();
      if (["script", "base", "meta", "link", "object", "applet", "frame", "style"].includes(tag)) bad.push(`<${tag}>`);
      for (const a of el.attributes) {
        const n = a.name.toLowerCase();
        if (n.startsWith("on") || n === "srcdoc") bad.push(`<${tag} ${n}>`);
        const vals = n === "srcset" ? a.value.split(",") : n === "values" ? a.value.split(";") : [a.value];
        if (/^(href|src|action|formaction|xlink:href|data|poster|srcset|background|values|to|from)$/.test(n) && vals.some(badUrl)) bad.push(`<${tag} ${n}=${a.value.slice(0, 30)}>`);
      }
      if (el.content) walk(el.content);
    }
  };
  let s = html;
  for (let i = 0; i < 2; i++) {
    const d = new JSDOM(`<!doctype html><body>${s}`).window.document;
    walk(d);
    s = d.body.innerHTML;
  }
  return bad;
}
function auditMd(md) {
  const bad = [];
  const prose = md.replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "").replace(/\\[\\`\[\]<>!]/g, "_").replace(/(?<!`)(`+)(?!`)[^\n]*?(?<!`)\1(?!`)/g, "");
  for (const m of prose.matchAll(/\[(?:[^\[\]]|\[[^\[\]]*\])*\]\(\s*<?([^)>\s]*)/g)) if (badUrl(m[1].replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)))) bad.push("link " + m[1].slice(0, 30));
  // Link titles are attribute text to a Markdown parser, never raw HTML.
  const text = prose.replace(/\]\([^\s)]*\s+"(?:[^"\\\n]|\\.)*"\)/g, "]");
  for (const m of text.matchAll(/(?<!\\)<\/?[a-zA-Z!][^>\n]*>|(?<!\\)<(javascript|vbscript|data):/g)) bad.push("raw " + m[0].slice(0, 40));
  return bad;
}
payloads.forEach((x, i) => add(`xss-${i}`, async () => {
  const r = await run(["--format", "json", "--url", "https://example.com/p"], doc(`<div>${x}</div>`));
  status(r);
  const j = JSON.parse(r.out);
  check(j.ok && j.content, "no article");
  const bad = [...audit(j.content), ...auditMd(j.markdown)];
  check(!bad.length, [...new Set(bad)].slice(0, 4).join("; "));
  return r.ms;
}));

// CLI behaviour.
const file = (rel, text = doc("")) => { const f = path.join(TMP, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f; };
const cli = (name, fn) => add(name, fn);
const expect = async (args, code, input, opts) => { const r = await run(args, input, opts); status(r, code); if (code) check(r.err.length, "no message on stderr"); return r; };
cli("cli-exit2", async () => { for (const a of [["--nope"], ["--format", "pdf"], ["--format"], ["--char-threshold", "x"], ["--char-threshold=-1"], ["a", "b"], ["--strict=1"], ["--dir", "."]]) await expect(a, 2); });
cli("cli-strict", async () => { const r = await expect(["--strict"], 1, ""); check(r.out === "", "stdout not empty"); });
cli("cli-stdin-flags", async () => { for (const a of [[], ["-"], ["--format=text"], ["--format=json", "--char-threshold=10", "-"]]) check((await expect(a, 0, doc(""))).out.includes("quick brown"), "no text: " + a); });
cli("cli-io", async () => { await expect(["missing.html"], 1); fs.mkdirSync(path.join(TMP, "adir")); await expect(["adir"], 1); });
cli("cli-paths", async () => { check((await expect([file("sp ace/ünï cödé 日本.html")], 0)).out.includes("quick"), "no text"); });
cli("cli-out", async () => {
  const f = file("o/in.html");
  await expect([f, "--out", "o/nodir/x.md"], 1);
  fs.mkdirSync(path.join(TMP, "o/isdir"));
  await expect([f, "--out", "o/isdir"], 1);
  const rs = await Promise.all(Array.from({ length: 8 }, () => run([f, "--out", "o/same.md"])));
  check(rs.some((r) => r.code === 0), "no concurrent writer succeeded");
  check(fs.readFileSync(path.join(TMP, "o/same.md"), "utf8").includes("quick"), "bad output");
  const left = fs.readdirSync(path.join(TMP, "o")).filter((n) => n.includes("tmp"));
  check(!left.length, "temporary left: " + left);
  fs.writeFileSync(path.join(TMP, "o/same.md.bleedability-tmp"), "mine");
  await expect([f, "--out", "o/same.md"], 0);
  check(fs.readFileSync(path.join(TMP, "o/same.md.bleedability-tmp"), "utf8") === "mine", "clobbered a user file");
});
cli("cli-closed-stdout", async () => { await expect(["--format", "json"], 0, doc(P.repeat(20000)), { closeStdout: true }); });
cli("cli-dir-bad", async () => {
  file("d/in/good.html"); fs.mkdirSync(path.join(TMP, "d/in/sub.html")); file("d/in/empty.html", "");
  await expect(["--dir", "d/in", "--out", "d/out", "--strict"], 1);
  check(fs.existsSync(path.join(TMP, "d/out/good.md")), "good file not converted");
});
cli("cli-dir-overlap", async () => {
  const a = file("v/site/a.html"), b = file("v/site/sub/a.html", "keep"), c = file("v/site/sub/site/sub/a.html", "keep2");
  for (const [i, o] of [["v/site", "v/site"], ["v/site", "v/site/sub"], ["v/site/sub", "v/site"], ["v/site", "v"], ["v/site/sub", "v/site/sub/../sub"]])
    await expect(["--dir", i, "--out", o, "--format", "html"], 2);
  check(fs.readFileSync(a, "utf8") === doc("") && fs.readFileSync(b, "utf8") === "keep" && fs.readFileSync(c, "utf8") === "keep2", "input overwritten");
  await expect(["--dir", "v/site", "--out", "v/site/md"], 0);
});
cli("cli-dir-collide", async () => {
  file("c/in/a.html"); file("c/in/a.htm"); file("c/in/B.html"); file("c/in/b.htm");
  const r = await expect(["--dir", "c/in", "--out", "c/out"], 1);
  // B.md and b.md are one file only where the file system merges names.
  const merges = fs.existsSync(path.join(TMP, "c/in/A.HTML"));
  check((r.err.match(/would produce/g) ?? []).length === (merges ? 4 : 2), "collision not reported: " + r.err.slice(0, 200));
  check(!fs.existsSync(path.join(TMP, "c/out/a.md")) && fs.existsSync(path.join(TMP, "c/out/B.md")) === !merges, "colliding output written");
});
cli("cli-out-is-input", async () => {
  const f = file("s/in.html"), body = fs.readFileSync(f, "utf8");
  for (const o of ["s/in.html", "s/./in.html", f]) await expect(["s/in.html", "--out", o], 2);
  if (process.platform === "win32") await expect(["s/in.html", "--out", "S/IN.HTML"], 2);
  fs.linkSync(f, path.join(TMP, "s/hard.md"));
  await expect(["s/in.html", "--out", "s/hard.md"], 2);
  check(fs.readFileSync(f, "utf8") === body, "input overwritten");
});
cli("cli-no-clobber-manifest", async () => {
  file("n/in/a.html"); file("n/in/b.html"); file("n/out/a.md", "keep");
  await expect(["--dir", "n/in", "--out", "n/out", "--no-clobber", "--manifest", "n/m.json"], 1);
  const m = JSON.parse(fs.readFileSync(path.join(TMP, "n/m.json"), "utf8"));
  check(m.written.length === 1 && m.failed.length === 1 && m.skipped.length === 0, "manifest: " + JSON.stringify(m));
  check(fs.readFileSync(path.join(TMP, "n/out/a.md"), "utf8") === "keep", "clobbered");
});
cli("cli-budgets-charset", async () => {
  check((await expect(["--max-bytes", "10"], 1, doc(""))).err.includes("--max-bytes"), "byte budget");
  check((await expect([file("m/a.html"), "--max-bytes", "10"], 1)).err.includes("--max-bytes"), "file byte budget");
  check((await expect(["--max-nodes", "5"], 1, doc(""))).err.includes("--max-nodes"), "node budget");
  const sjis = Buffer.concat([Buffer.from("<meta charset=Shift_JIS><p>"), Buffer.from([0x93, 0xfa]), Buffer.from("</p>")]);
  check((await expect(["--format", "text"], 0, sjis)).out.includes("\u65e5"), "Shift_JIS not decoded");
  await expect(["--strict", "--metadata-only"], 1, "");
  await expect(["--strict", "--char-threshold", "0"], 1, "");
});

cli("cli-max-elements-stops-early", async () => {
  const many = "<p>Short paragraph.</p>\n".repeat(500000);
  const full = await run(["--check"], many), cut = await run(["--check", "--max-elements", "5"], many);
  status(cut, 1);
  check(cut.err.includes("--max-elements 5"), "element budget: " + cut.err);
  check(cut.ms < full.ms / 2, `the whole page was built first: ${cut.ms}ms against ${full.ms}ms`);
});
cli("cli-framesets-stay-linear", async () => {
  // Nested framesets, and framesets that may no longer replace a large body.
  for (const page of ["<frameset>".repeat(200000), "<div>".repeat(300) + "<p>x</p>".repeat(100000) + "<frameset></frameset>".repeat(100000)]) {
    const r = await run(["--check", "--max-elements", "5"], page);
    status(r, 1);
    check(r.ms < 3000, `framesets took ${r.ms}ms`);
  }
});
cli("cli-check-shadow", async () => {
  const f = file("k/shadow.html", `<!doctype html><title>t</title><body><article><div><template shadowrootmode="open">${P.replace(/<\/?p>/g, "").repeat(9).replace(/^|$/g, (m, at) => at ? "</p>" : "<p>").repeat(2)}</template></div></article></body>`);
  const a = JSON.parse((await expect([f, "--format", "json"], 0)).out);
  check(a.ok && a.length > 1500, "shadow text not extracted: " + a.length);
  check((await expect([f, "--check"], 0)).out.trim() === "true", "--check misses shadow text");
  const r = await run([f, "--check", "--compat"]);
  status(r, 1);
  check(r.out.trim() === "false", "--compat --check reads shadow text");
});

const t0 = Date.now(), failed = [], times = [];
let next = 0;
async function runCase(c) {
  const t = Date.now();
  try { const ms = await c.fn(); times.push([ms ?? Date.now() - t, c.name]); }
  catch (e) { failed.push(`FAIL ${c.name}: ${e.message.replace(/\s+/g, " ").slice(0, 170)}`); times.push([Date.now() - t, c.name]); }
}
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < cases.length) await runCase(cases[next++]);
}));
await runCase(alone);
fs.rmSync(TMP, { recursive: true, force: true });
for (const f of failed.sort()) console.log(f);
console.log("slowest: " + times.sort((a, b) => b[0] - a[0]).slice(0, 5).map(([m, n]) => `${n} ${m}ms`).join(", "));
console.log(`hostile: ${cases.length + 1 - failed.length}/${cases.length + 1} passed in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
process.exit(failed.length ? 1 : 0);
