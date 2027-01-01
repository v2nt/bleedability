# Performance and accuracy

[Home](../README.md) · [Raw timings](../tests/bench/results.md) · [Other extractors](../tests/bench/compare.md) · [Accuracy by page type](../tests/accuracy/README.md)

## Speed and memory

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/bench-dark.svg">
    <img src="assets/bench-light.svg" width="760" alt="bleedability vs Readability with jsdom. Fresh 244 KB page, 18.27 vs 1,009.07 ms. Warm 15 KiB page, 0.42 vs 7.34 ms. Repeat 130-page batch, 298 vs 10,347 ms. Peak batch memory, 26 vs 1,434 MiB.">
  </picture>
</p>

The PC has an Intel Core i7-11800H and 32 GiB RAM. The reference uses jsdom 31.3.0 on Node 26.15.1. Ratios use the values in the raw results before rounding for this table. Both sides emit plain text only. Spread and first-run times are in [results.md](../tests/bench/results.md).

<details>
<summary>All eight measurements, including small articles</summary>

| Run | bleedability | Readability + jsdom | Ratio |
|---|---:|---:|---:|
| 244 KB page, new process | 18.3 ms | 1,009 ms | 55x |
| 15 KiB article, new process | 9.1 ms | 854 ms | 94x |
| 756 B article, new process | 7.4 ms | 831 ms | 113x |
| 15 KiB article, both already running | 0.42 ms | 7.34 ms | 17x |
| 756 B article, both already running | 0.08 ms | 4.11 ms | about 51x |
| 130 pages, one process | 0.30 s | 10.35 s | 35x |
| Peak memory, 244 KB page | 7.5 MiB | 145 MiB | 19x |
| Peak memory, 130 pages | 26 MiB | 1,434 MiB | 54x |

</details>

Most of the single-page gap is Node starting up. The "already running" rows leave that out: Readability in a warm Node process against one open [`--stream`](cli.md#many-pages) process, called from Node through a pipe with the small client in [stream.mjs](../tests/bench/stream.mjs). Starting a new process for each small article is slower than a warm Node. The 130-page rows use `--dir`, which converts up to four pages at once; with `BLOOD_THREADS=1` that batch took 0.57 s and 20 MiB on an [earlier build](../tests/bench/compare.md#folders).

On the first batch of 130 newly written files, bleedability took 13.35 s and Readability took 10.45 s. On this PC, bleedability and dom_smoothie are slow to open each new file the first time, but Node is not. The likely cause is antivirus scanning, which we have not confirmed. Later runs over the same files take the time in the table. The Windows binary is 2.3 MiB, of which the character set and host name tables are about 0.4 MiB. The runs use default mode.

Writing the 130 test pages as HTML in one stream took 385 ms in default mode, 257 ms with `--compat` and 436 ms with the Rust library dom_smoothie. On 1,497 larger mixed pages bleedability took 7.77 s and dom_smoothie 8.31 s. dom_smoothie was faster on documentation, listing and product pages. See [compare.md](../tests/bench/compare.md).

Reproduce with `tests/bench/bench.ps1` (Windows) or `tests/bench/bench.sh` (macOS, Linux).

The dependency update to jsdom 31.3.0 made one new process for the 244 KB page about 4% slower on Linux, because jsdom now takes about 110 ms longer to load. The 130-page stream became 7% faster. Linkedom and Defuddle did not change. [deps.md](../tests/bench/deps.md) has the measurements, and `node tests/bench/deps.mjs` repeats them on another machine.

## Parity with Readability

These figures are for `--compat`. Measured on Readability's own 130 test pages against snapshots made by running commit `ab4027a` with jsdom ([report.json](../tests/oracle/report.json)):

| Metric | Result |
|---|---:|
| Crashes | 0 / 130 |
| Mean / median token F1 | 1.000 / 1.000 |
| Title, byline and site name match | 100% each |
| Identical text, identical simplified HTML structure | 130 / 130 each |

The comparison allows for the elements and attributes this tool removes for safety. The snapshots come from running Readability, and they agree with its checked-in expectations on every page. `--check` also gives the expected answer on all 130, in both modes.

These pages guided the port, so they are not an independent sample. [mutate.mjs](../tests/oracle/mutate.mjs) therefore damages the same pages at random and compares the result with the live library. In the recorded run (seeds 73 and 404, three rounds each, [mutation-report.json](../tests/oracle/mutation-report.json)):

- 780 comparisons, 755 of them on distinct changed inputs, with no crashes.
- All 780 matched on article presence. All 729 with a reference article also matched on text and metadata. The seven table-text differences seen with jsdom 26.1.0 disappeared with jsdom 31.3.0.
- 728 of 729 articles (99.9%) matched on normalized HTML. The other differs in how markup inside `<iframe>` is escaped (`embedded-videos` in seed 404), which is deliberate: it is never written as live markup.

A third check on an earlier build used 306 live pages linked from upstream issues, which played no part in the original port. `--compat` returned the same text as Readability with jsdom on all 306. Metadata differed only where Readability returns null and this tool an empty value, or the reverse. Those pages are not in the repository, because they belong to their publishers.

**Default mode** differs from Readability on purpose. On the 130 test pages its mean token F1 against Readability is 0.9971 and 103 pages have identical text. The largest difference is `wikipedia-3`, where formulas count as text (0.865). Two independent reviews of earlier builds read 172 pages that differed at the time and judged 125 better, 38 neutral, 7 mixed and 2 worse. A third review read 44 pages changed by later work and judged 34 better, 2 neutral, 8 mixed and none worse; the three defects it found are fixed.

To inspect all differences, run this after the [build](install.md#from-source) and [test setup](../CONTRIBUTING.md#prerequisites). On Windows, append `.exe` to the binary path. Each entry in `cases` records text, structure and metadata matches. Both modes use the same reference.

```sh
node tests/oracle/compare.mjs --bin dist/bleedability --fixtures tests/fixtures/test-pages --oracle tests/oracle/snapshots --mode default --out dist/default.json
node -e "console.table(require('./dist/default.json').cases.filter(p => !p.textExact).map(p => [p.name, p.f1]))"
```

## Human annotations

The Article Extraction Benchmark scores text marked by people as follows. Runs of four words are compared, match rates are averaged over the pages, and one F1 is taken from them. Higher is better:

| Set | Pages | Readability | Default mode | Pages better / worse |
|---|---:|---:|---:|---:|
| Webis web content extraction set | 3,870 | 0.8846 | 0.8912 | 482 / 257 |
| Article Extraction Benchmark | 181 | 0.9425 | 0.9444 | 24 / 14 |

The plain mean of the F1 of each page is lower and shows the same order: 0.8552 against 0.8648 on the first set and 0.9374 against 0.9397 on the second. The second set is one of the seven parts of the first. Pages count as better or worse when their F1 moves by more than 0.001.

The default mode figures come from an earlier build and were not measured again after the rules of 2026-12-30. These pages were used while tuning, so they are not an unseen test, and the lead is small. On the larger set, a change over 0.1 F1 went our way on 85 pages and against us on 17.

Readability scores higher on two of the seven parts of that set. In `cetd` (0.9097 against 0.9090), nearly all the pages that scored lower when last read one by one (122 of 123, on an earlier build) are ones where default mode removes the "[edit]" links from Wikipedia headings, which the marked text includes. In `cleanportaleval` (0.9251 against 0.9242) four pages score lower and none higher. Most of the big losses elsewhere are short posts whose marked text counts reader comments as content.

On the same 3,870 pages an earlier build of `--compat` gave the same text as Readability on jsdom for 3,859. Of the other 11, nine differed in the older jsdom version's handling of loose table text and two differed by a space.

## Held-out pages

We also measured 511 pages of seven types from [WCXB](https://github.com/Murrough-Foley/web-content-extraction-benchmark), scored by word F1 averaged over pages:

| Extractor | F1 | Precision | Recall |
|---|---:|---:|---:|
| **bleedability** | 0.8916 | 0.8676 | 0.9515 |
| rs-trafilatura | 0.8905 | 0.8941 | 0.9260 |
| Defuddle | 0.8643 | 0.8700 | 0.9059 |
| dom_smoothie | 0.8409 | 0.8804 | 0.8576 |
| bleedability `--compat` | 0.8281 | 0.8614 | 0.8556 |

Default mode and rs-trafilatura are level: 0.0006 is too small a gap to rank them. Default mode finds the most text (recall) and keeps more clutter than the other three tools (lower precision). We checked these totals seventeen times, which makes them weaker evidence than a single look. No rule was added because of them, and one was dropped. Scores by page type are in [tests/accuracy](../tests/accuracy/README.md).
