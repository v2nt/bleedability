// node phases.mjs LIBRARY FILE...: Readability over the given pages in one process, with the time of each
// phase kept apart. LIBRARY is jsdom or linkedom; the packages resolve next to this file.
// Prints one JSON line: milliseconds for import, parse, extract and serialize, the pages, the empty
// answers, the failures, the characters of text and HTML and the peak memory in KiB. Used by ../deps.mjs. Like tools.mjs, it never
// yields to the event loop between pages, so closed jsdom windows stay in memory until the end.
import fs from "node:fs";

const [library, ...files] = process.argv.slice(2);
const URL = "https://example.com/a/";
const began = performance.now();
const { Readability } = await import("@mozilla/readability");
let parse;
if (library === "jsdom") {
  const { JSDOM, VirtualConsole } = await import("jsdom");
  parse = (html) => {
    const dom = new JSDOM(html, { url: URL, virtualConsole: new VirtualConsole() });
    return { document: dom.window.document, close: () => dom.window.close() };
  };
} else if (library === "linkedom") {
  const { parseHTML } = await import("linkedom");
  parse = (html) => ({ document: parseHTML(html).document, close: () => {} });
} else {
  throw new Error("LIBRARY is jsdom or linkedom");
}
const ms = { import: performance.now() - began, parse: 0, extract: 0, serialize: 0 };
const count = { pages: 0, empty: 0, failed: 0, text: 0, html: 0 };
for (const file of files) {
  const html = fs.readFileSync(file, "utf8");
  count.pages += 1;
  try {
    let t = performance.now();
    const { document, close } = parse(html);
    ms.parse += performance.now() - t;
    t = performance.now();
    // The element itself, so that writing the HTML can be timed on its own.
    const article = new Readability(document, { serializer: (el) => el }).parse();
    ms.extract += performance.now() - t;
    t = performance.now();
    const content = article ? article.content.innerHTML : "";
    ms.serialize += performance.now() - t;
    if (!content) count.empty += 1;
    count.text += article?.textContent?.length ?? 0;
    count.html += content.length;
    close();
  } catch {
    count.failed += 1;
  }
}
console.log(JSON.stringify({ ...Object.fromEntries(Object.entries(ms).map(([k, v]) => [k, Math.round(v)])), ...count, maxRSS: process.resourceUsage().maxRSS }));
