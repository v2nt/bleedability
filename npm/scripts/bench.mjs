// Compares the package with @mozilla/readability on jsdom and on linkedom, one library per process.
// Usage: node npm/scripts/bench.mjs [--linkedom DIR]
// Needs `npm ci --prefix tests/oracle`; DIR is a folder where linkedom is installed.
// Row `all` is one pass over the 130 fixtures. Every library parses the page, extracts it and hands over text and HTML.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const url = 'http://fakehost/test/page.html';
const [first, second] = process.argv.slice(2);

if (first === '--child') {
  const [, , , , library, linkedomDir, job] = process.argv;
  const oracle = createRequire(resolve(root, 'tests/oracle/package.json'));
  const began = performance.now();
  let run;
  if (library === 'wasm') {
    const { load } = await import('../node.js');
    const lib = await load();
    run = (html) => lib.extract(html, { url });
  } else {
    const { Readability } = oracle('@mozilla/readability');
    if (library === 'jsdom') {
      const { JSDOM } = oracle('jsdom');
      run = (html) => {
        const { window } = new JSDOM(html, { url });
        const article = new Readability(window.document).parse();
        window.close();
        return article;
      };
    } else {
      const { parseHTML } = await import(pathToFileURL(createRequire(resolve(linkedomDir, 'package.json')).resolve('linkedom')).href);
      run = (html) => new Readability(parseHTML(html).document).parse();
    }
  }
  const pages = resolve(root, 'tests/fixtures/test-pages');
  const names = job === 'all' ? readdirSync(pages) : [job];
  const sources = names.map((name) => readFileSync(resolve(pages, name, 'source.html'), 'utf8'));
  run(sources[0]);
  const ready = performance.now() - began;
  const times = [];
  let failed = 0;
  const until = performance.now() + (job === 'all' ? 0 : 4000);
  do {
    const at = performance.now();
    for (const html of sources) {
      try {
        run(html);
      } catch {
        failed += 1;
      }
    }
    times.push(performance.now() - at);
  } while (performance.now() < until);
  // The second half only, when the engine has compiled the hot code.
  const warm = times.slice(times.length >> 1).sort((a, b) => a - b);
  console.log(JSON.stringify({ ready, median: warm[warm.length >> 1], runs: times.length, failed, peak: process.resourceUsage().maxRSS / 1024 }));
} else {
  const linkedomDir = first === '--linkedom' ? resolve(second) : '';
  const jobs = ['001', 'wikipedia', 'all'];
  console.log('| Pages | Library | Import and first page | Time, warm | Peak memory | Runs | Failed |\n|---|---|---:|---:|---:|---:|---:|');
  for (const job of jobs) {
    for (const library of linkedomDir ? ['wasm', 'jsdom', 'linkedom'] : ['wasm', 'jsdom']) {
      const { status, stdout, stderr } = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--child', '-', library, linkedomDir || '-', job], { encoding: 'utf8' });
      if (status !== 0) {
        console.log(`| ${job} | ${library} | failed: ${stderr.trim().split('\n').find((line) => /Error/.test(line)) ?? status} |`);
        continue;
      }
      const r = JSON.parse(stdout);
      console.log(`| ${job} | ${library} | ${r.ready.toFixed(0)} ms | ${r.median.toFixed(2)} ms | ${r.peak.toFixed(0)} MiB | ${r.runs} | ${r.failed} |`);
    }
  }
}
