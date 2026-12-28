// The Node side of the benchmark: the same work as `bleedability --format text`.
// Usage: node node-extract.mjs <file> --url <base>  |  node node-extract.mjs --dir <inDir> --out <outDir> --url <base>
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const require = createRequire(new URL("../oracle/package.json", import.meta.url));
const { Readability } = require("@mozilla/readability");
const { JSDOM, VirtualConsole } = require("jsdom");

export function extract(html, url) {
  const dom = new JSDOM(html, { url, virtualConsole: new VirtualConsole() });
  const text = new Readability(dom.window.document).parse()?.textContent ?? "";
  dom.window.close();
  return text;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const flag = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const url = flag("--url") ?? "https://example.com/";
  if (flag("--dir")) {
    fs.mkdirSync(flag("--out"), { recursive: true });
    for (const name of fs.readdirSync(flag("--dir"))) {
      const text = extract(fs.readFileSync(path.join(flag("--dir"), name), "utf8"), url);
      fs.writeFileSync(path.join(flag("--out"), name.replace(/\.html$/, ".txt")), text);
    }
  } else {
    process.stdout.write(extract(fs.readFileSync(args[0], "utf8"), url));
  }
}
