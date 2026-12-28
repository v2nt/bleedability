// `--compat` against the real Readability on jsdom. No scripts run and nothing is loaded: jsdom's
// defaults, and no `resources` or `runScripts` option may be added here.
import { createRequire } from "node:module";
import { sanitized } from "../oracle/sanitize.mjs";
import { parse5 } from "./checks.mjs";
const require = createRequire(new URL("../oracle/package.json", import.meta.url));
const { JSDOM, VirtualConsole } = require("jsdom");
const { Readability, isProbablyReaderable } = require("@mozilla/readability");

const FIELDS = ["title", "byline", "siteName", "publishedTime", "excerpt", "lang", "dir", "length", "textContent"];
// As in tests/oracle/mutate.mjs: comments and the escaping of quotes and attribute brackets do not count.
const canon = (h) => h.replace(/="[^"]*"|<!--[\s\S]*?-->/g, (v) => v[0] === "<" ? "" : v).replace(/&#39;/g, "'").replace(/="[^"]*"/g, (v) => v.replace(/&lt;/g, "<").replace(/&gt;/g, ">")).replace(/&quot;/g, '"');

function read(html, url) {
  const dom = new JSDOM(html, { url, virtualConsole: new VirtualConsole() });
  const doc = dom.window.document, readerable = isProbablyReaderable(doc);
  const classesToPreserve = html.match(/\b(?:language|lang)-[^\s"'<>]+/g) ?? [];
  const a = new Readability(doc, { serializer: (el) => el, classesToPreserve }).parse();
  // bleedability keeps language classes on code only, also with --compat.
  for (const el of a?.content.querySelectorAll?.("[class]") ?? []) if (!/^(?:pre|code)$/i.test(el.tagName)) {
    const kept = el.getAttribute("class").split(/\s+/).filter((c) => c && !/^(?:language|lang)-/.test(c)).join(" ");
    if (kept) el.setAttribute("class", kept); else el.removeAttribute("class");
  }
  if (a) a.content = sanitized(a.content);
  dom.window.close();
  return { a, readerable };
}
function differences(got, { a, readerable }, check) {
  const d = [];
  if (got.ok !== !!a?.textContent?.trim()) d.push(["presence", `${got.ok} / ${!!a}`]);
  else if (a) {
    for (const k of FIELDS) if ((got[k] || "") !== (a[k] || "")) {
      const x = String(got[k] ?? ""), y = String(a[k] ?? "");
      let i = 0;
      while (i < x.length && x[i] === y[i]) i++;
      d.push([k, `at ${i}: ${JSON.stringify(x.slice(Math.max(0, i - 20), i + 50))} / ${JSON.stringify(y.slice(Math.max(0, i - 20), i + 50))}`]);
    }
    if (!d.length) {
      const x = canon(got.content), y = canon(a.content);
      let i = 0;
      while (i < x.length && x[i] === y[i]) i++;
      if (x !== y) d.push(["html", `at ${i}: ${JSON.stringify(x.slice(Math.max(0, i - 40), i + 60))} / ${JSON.stringify(y.slice(Math.max(0, i - 40), i + 60))}`]);
    }
  }
  if (check !== undefined && (check.trim() === "true") !== readerable) d.push(["check", `${check.trim()} / ${readerable}`]);
  return d;
}
export function reference(html, url, got, check) {
  html = html.toWellFormed();
  let ref;
  try { ref = read(html, url); } catch (e) { return { state: `reference throws: ${String(e.message).slice(0, 80)}`, out: [] }; }
  let d = differences(got, ref, check);
  if (!d.length) return { state: ref.a ? "same" : "same, no article", out: [] };
  // jsdom puts loose table text after the table. Written out by parse5 it is already in front.
  try { if (!differences(got, read(parse5.serialize(parse5.parse(html)), url), check).length) return { state: "same after jsdom table fix", out: [] }; } catch {}
  return { state: `differs: ${d.map(([k]) => k).join()}`, out: d.map(([k, v]) => [`compat:${k}`, v]) };
}
