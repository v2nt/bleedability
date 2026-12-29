// node tools.mjs TOOL stdout < PAGES.stream, or node tools.mjs TOOL files IN_DIR OUT_DIR: article HTML of every page in one process.
// Ends with "pages N empty N failed N" on stderr.
import fs from "node:fs";
import path from "node:path";

const [tool, mode, input, output] = process.argv.slice(2);
const URL = "https://example.com/a/";
const load = {
  defuddle: async () => {
    const { parseHTML } = await import("linkedom");
    const { Defuddle } = await import("defuddle/node");
    // Without useAsync: false it may fetch content from third-party services.
    return async (html) => (await Defuddle(parseHTML(html).document, URL, { useAsync: false })).content;
  },
  "readability+linkedom": async () => {
    const { parseHTML } = await import("linkedom");
    const { Readability } = await import("@mozilla/readability");
    return (html) => new Readability(parseHTML(html).document).parse()?.content;
  },
  "readability+jsdom": async () => {
    const { JSDOM, VirtualConsole } = await import("jsdom");
    const { Readability } = await import("@mozilla/readability");
    return (html) => {
      const dom = new JSDOM(html, { url: URL, virtualConsole: new VirtualConsole() });
      const content = new Readability(dom.window.document).parse()?.content;
      dom.window.close();
      return content;
    };
  },
};
console.log = console.warn = console.error = () => {};
const extract = await load[tool]();
let count = 0;
let empty = 0;
let failed = 0;
async function article(page) {
  count += 1;
  try {
    const html = (await extract(page.toString("utf8"))) ?? "";
    if (html === "") empty += 1;
    return html;
  } catch {
    failed += 1;
    return "";
  }
}
if (mode === "stdout") {
  // The stream holds, per page, a line "BYTES URL" and then the page.
  const all = fs.readFileSync(0);
  for (let at = 0; at < all.length; ) {
    const start = all.indexOf(10, at) + 1;
    at = start + parseInt(all.toString("latin1", at, start), 10);
    fs.writeSync(1, await article(all.subarray(start, at)));
  }
} else {
  for (const name of fs.readdirSync(input).sort()) {
    fs.writeFileSync(path.join(output, name), await article(fs.readFileSync(path.join(input, name))));
  }
}
process.stderr.write(`pages ${count} empty ${empty} failed ${failed}\n`);
