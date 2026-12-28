import fs from "node:fs";
import path from "node:path";
import { Readability } from "@mozilla/readability";
import { JSDOM } from "jsdom";

// Usage:
//   node oracle.mjs <htmlFile> [--url <baseUrl>]
//   node oracle.mjs --dir <fixturesDir> --out <oracleDir>
const args = process.argv.slice(2);

function extractOne(html, url) {
  const dom = new JSDOM(html, { url: url || "https://example.com/" });
  const reader = new Readability(dom.window.document);
  const article = reader.parse();
  if (!article) {
    return { ok: false, title: null, byline: null, siteName: null, publishedTime: null, excerpt: null, lang: null, dir: null, length: 0, textContent: "", content: "" };
  }
  return {
    ok: true,
    title: article.title ?? null,
    byline: article.byline ?? null,
    siteName: article.siteName ?? null,
    publishedTime: article.publishedTime ?? null,
    excerpt: article.excerpt ?? null,
    lang: article.lang ?? null,
    dir: article.dir ?? null,
    length: article.length ?? 0,
    textContent: article.textContent ?? "",
    content: article.content ?? "",
  };
}

const dirIdx = args.indexOf("--dir");
if (dirIdx !== -1) {
  const inDir = args[dirIdx + 1];
  const outIdx = args.indexOf("--out");
  const outDir = outIdx !== -1 ? args[outIdx + 1] : path.join(inDir, ".oracle");
  fs.mkdirSync(outDir, { recursive: true });
  const entries = fs.readdirSync(inDir, { withFileTypes: true });
  let count = 0;
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    const srcPath = path.join(inDir, e.name, "source.html");
    if (!fs.existsSync(srcPath)) continue;
    const urlPath = path.join(inDir, e.name, "url.txt");
    const url = fs.existsSync(urlPath) ? fs.readFileSync(urlPath, "utf8").trim() : "https://example.com/";
    const html = fs.readFileSync(srcPath, "utf8");
    const result = extractOne(html, url);
    fs.writeFileSync(path.join(outDir, `${e.name}.json`), JSON.stringify(result, null, 2));
    count += 1;
  }
  console.log(`Generated ${count} oracle snapshots in ${outDir}`);
  process.exit(0);
}

const file = args[0];
if (!file) {
  console.error("Usage: node oracle.mjs <htmlFile> [--url <baseUrl>] | --dir <fixturesDir> --out <oracleDir>");
  process.exit(2);
}
const urlIdx = args.indexOf("--url");
const url = urlIdx !== -1 ? args[urlIdx + 1] : "https://example.com/";
const html = fs.readFileSync(file, "utf8");
console.log(JSON.stringify(extractOne(html, url), null, 2));
