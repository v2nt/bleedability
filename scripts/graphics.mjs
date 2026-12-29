// Run from the repository root. See DESIGN.md for the optional PNG renderer.
import { readFileSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";

const read = path => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const results = read("tests/bench/results.md");
const { textExact } = JSON.parse(read("tests/oracle/report.json"));
// Keep units and page counts tied to the measured workload. Fail if it changes.
assert.match(results, /OS: Windows_NT 10\.0\.\d+ x64/);
function table(heading) {
  const section = results.split(/^## /m).find(s => s.startsWith(heading + "\n"));
  assert(section, "Missing benchmark: " + heading);
  const rows = section.split("\n").filter(line => line.startsWith("| "))
    .map(line => line.split("|").slice(1, -1).map(cell => cell.trim()));
  return (label, column = 4) => {
    const found = rows.filter(row => row[0] === label);
    assert.equal(found.length, 1, label);
    const n = Number(found[0][column]);
    assert(n > 0 && Number.isFinite(n), label);
    return n;
  };
}

const single = table("One page, fresh process each run (wikipedia, 244186 bytes)");
const small = table("Small articles");
const batch = table("Batch of 130 pages, one process");
const memory = table("Peak resident memory");
const time = [batch("bleedability"), batch("node")];
const peak = [1, 2].map(col => memory("Batch of 130 pages", col) / 1024);
const warm = [small("15360 bytes, bleedability, warm --stream"), small("15360 bytes, node, warm in-process")];
const fresh = [single("bleedability"), single("node")];
const data = [
  ["244 KB · fresh process", fresh, "ms", 2],
  ["15 KiB · warm stream", warm, "ms", 2],
  ["130 pages · repeat run", time, "ms", 0],
  ["130 pages · peak RAM", peak, "MiB", 0],
];

const themes = {
  light: ["#f4f7fb", "#1e2227", "#4e5359", "#c52b30", "#d4dbe5", "#73787f"],
  dark: ["#0f1216", "#dee2e7", "#9a9fa6", "#e8605b", "#232930", "#73787f"],
};
function svg(w, h, title, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}">
  <title>${title}</title>
  ${body.join("\n  ")}
</svg>
`;
}
const rect = (x, y, w, h, color) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`;
const text = (x, y, size, color, str, anchor = "start", weight = 400) =>
  `<text x="${x}" y="${y}" fill="${color}" font-family="Bahnschrift, 'DIN Alternate', 'Segoe UI', sans-serif" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${str}</text>`;

const mono = (...args) => text(...args).replace(/font-family="[^"]+"/,
  'font-family="Cascadia Mono, Consolas, monospace"');

function chart([bg, ink, quiet, red, line, gray]) {
  const parts = [
    rect(0, 0, 760, 366, bg), rect(0, 0, 760, 4, red),
    text(24, 40, 17, quiet, "Plain text · Windows 11"),
    text(411, 40, 18, red, "bleedability", "end", 700),
    text(631, 40, 18, ink, "Readability + jsdom", "end", 700),
    text(735, 40, 16, quiet, "Ratio", "end"),
  ];
  for (const [i, [label, [a, b], unit, digits]] of data.entries()) {
    assert(a > 0 && b > a, label);
    const y = 88 + i * 68;
    parts.push(rect(24, y - 30, 712, 1, line), text(24, y, 18, ink, label),
      mono(411, y, 20, red, a.toFixed(digits) + " " + unit, "end", 700),
      mono(631, y, 19, ink, b.toFixed(digits) + " " + unit, "end"),
      mono(735, y, 24, ink, Math.round(b / a) + "×", "end", 700),
      rect(24, y + 11, (712 * a / b).toFixed(2), 5, red),
      rect(24, y + 20, 712, 3, gray));
  }
  parts.push(text(24, 347, 15, quiet, "Median time or peak memory. Each gray bar is the reference for its row. Lower is better."));
  return svg(760, 366, "bleedability compared with Mozilla Readability on Node.js with jsdom", parts);
}

function asset(name, source) {
  const path = "docs/assets/" + name;
  if (process.argv.includes("--check")) assert.equal(read(path), source, "Regenerate " + name);
  else writeFileSync(path, source);
}
const comparison = read("tests/bench/compare.md").split("### One process, one input stream, all output to stdout\n")[1].split("\n### ")[0];
const times = new Map([...comparison.matchAll(/^\| ([^|]+) \| (\d+) \|/gm)].map(([, tool, ms]) => [tool, Number(ms)]));
const series = [
  ["bleedability", "bleedability"],
  ["bleedability --compat", "bleedability --compat"],
  ["dom_smoothie", "dom_smoothie"],
  ["rs-trafilatura", "rs-trafilatura"],
  ["readability+linkedom", "Readability + linkedom"],
  ["readability+jsdom", "Readability + jsdom"],
  ["defuddle", "Defuddle + linkedom"],
];
assert.equal(times.size, series.length);
function compare([bg, ink, , red, line, gray]) {
  const width = 440;
  const height = 404;
  const inset = 20;
  const rowWidth = width - 2 * inset;
  const parts = [
    rect(0, 0, width, height, bg), rect(0, 0, width, 4, red),
    text(inset, 39, 24, ink, "Median HTML extraction time", "start", 700),
  ];
  const max = Math.max(...times.values());
  for (const [i, [key, name]] of series.entries()) {
    const ms = times.get(key);
    assert(ms > 0, key);
    const y = 84 + i * 48;
    const highlight = i === 0;
    const color = highlight ? red : ink;
    const weight = highlight ? 700 : 400;
    parts.push(rect(inset, y - 29, rowWidth, 1, line),
      text(inset, y, 22, color, name, "start", weight),
      mono(width - inset, y, 22, color, ms + " ms", "end", weight),
      rect(inset, y + 8, (rowWidth * ms / max).toFixed(2), 7, highlight ? red : gray));
  }
  return svg(width, height, "Median HTML extraction time on 130 Mozilla fixtures in a single stream", parts);
}
for (const [mode, palette] of Object.entries(themes)) {
  asset("bench-" + mode + ".svg", chart(palette));
  asset("compare-" + mode + ".svg", compare(palette));
}

const [bg, ink, quiet, red, line] = themes.dark;
const logo = read("docs/assets/logo-dark.svg");
const light = logo.replaceAll("#dee2e7", "#1e2227").replaceAll("#dc1f3a", "#c52b30");
asset("logo-light.svg", light);
const word = name => logo.split(`<g id="${name}">`)[1].split("</g>")[0].replace("#dc1f3a", "#c52b30");
// The standalone mark and poster both use the leading b from the wordmark.
for (const [mode, source] of [["light", light], ["dark", logo]]) {
  const paths = source.match(/<path [^>]+\/>/g).slice(0, 2);
  asset("logo-mark-" + mode + ".svg", svg(64, 64, "bleedability", [
    `<g transform="translate(13 5)" fill="${themes[mode][1]}">${paths.join("")}</g>`,
  ]));
}
const poster = [
  rect(0, 0, 1280, 640, bg), rect(0, 0, 400, 640, "#c52b30"),
  `<g fill="#f4f7fb" fill-rule="evenodd" transform="translate(44 67) scale(1.6)">${word("bleed")}</g>`,
  `<g fill="#f4f7fb" fill-rule="evenodd" transform="translate(44 169) scale(1.6) translate(-180 0)">${word("ability")}</g>`,
  text(44, 360, 38, "#f4f7fb", "HTML to Markdown", "start", 700),
  text(44, 422, 34, "#f4f7fb", "No Node.js or"),
  text(44, 464, 34, "#f4f7fb", "browser required."),
  rect(44, 524, 312, 2, "#f4f7fb"),
  mono(44, 582, 30, "#f4f7fb", "WRITTEN IN BLOOD", "start", 700),
  rect(452, 64, 776, 84, "#15191e"),
  mono(480, 119, 34, ink, "$ bleedability page.html"),
  rect(452, 148, 776, 176, "#190f13"),
  mono(480, 213, 34, red, "− &lt;nav&gt;Home&lt;/nav&gt;"),
  mono(480, 285, 32, ink, "− &lt;p&gt;Run &lt;code&gt;git status&lt;/code&gt;.&lt;/p&gt;"),
  rect(452, 324, 776, 106, "#0d1915"),
  mono(480, 391, 42, "#7ccd8e", "+ Run `git status`.", "start", 700),
  rect(452, 464, 776, 1, line),
  mono(452, 522, 54, ink, textExact.matched + "/" + textExact.total, "start", 700),
  text(452, 565, 31, ink, "Exact text · --compat"),
  text(452, 604, 29, quiet, "Mozilla fixtures"),
  rect(840, 486, 1, 118, line),
  mono(880, 522, 54, ink, times.get("bleedability") + " ms", "start", 700),
  text(880, 565, 31, ink, "Median HTML time"),
  text(880, 604, 29, quiet, "130 pages · one stream"),
];
const source = svg(1280, 640, "bleedability · Written in Blood", poster);
asset("social-preview.svg", source);
if (process.argv.includes("--png")) {
  const { Resvg } = await import("../dist/art-tools/node_modules/@resvg/resvg-js/index.js");
  writeFileSync("docs/assets/social-preview.png", new Resvg(source).render().asPng());
}
