// Runs Defuddle over many pages with the same pipe protocol as `bleedability --stream`.
// It uses linkedom, like Defuddle's own command line, and never contacts other services.
import { Defuddle } from "defuddle/node";
import { parseHTML } from "linkedom";

const BLOCK = "address,article,aside,blockquote,br,dd,div,dl,dt,figcaption,figure,footer,h1,h2,h3,h4,h5,h6,header,hr,li,main,nav,ol,p,pre,section,table,td,th,tr,ul";
// Text with a line break around each block, so that neighbouring blocks do not become one word.
const text = (html) => {
  const { document } = parseHTML(`<!DOCTYPE html><html><body>${html}</body></html>`);
  for (const e of document.querySelectorAll("script,style")) e.remove();
  for (const e of document.querySelectorAll(BLOCK)) {
    e.before("\n");
    e.after("\n");
  }
  return document.body.textContent;
};
for (const k of ["log", "warn", "error", "info", "debug"]) console[k] = () => {};
const answer = (word, s) => {
  const body = Buffer.from(s);
  process.stdout.write(Buffer.concat([Buffer.from(`${word} ${body.length}\n`), body]));
};
let held = Buffer.alloc(0);
let need = 1;
let parts = [];
let size = 0;
for await (const chunk of process.stdin) {
  parts.push(chunk);
  size += chunk.length;
  if (size < need) continue;
  held = Buffer.concat(parts);
  for (;;) {
    const line = held.indexOf(10);
    if (line < 0) break;
    const [length, url] = held.toString("latin1", 0, line).split(" ");
    const end = line + 1 + Number(length);
    if (held.length < end) {
      need = end;
      break;
    }
    const html = held.toString("utf8", line + 1, end);
    held = held.subarray(end);
    need = 1;
    try {
      answer("ok", text((await Defuddle(html, url, { useAsync: false })).content));
    } catch (e) {
      answer("error", String(e?.message ?? e));
    }
  }
  parts = [held];
  size = held.length;
}
