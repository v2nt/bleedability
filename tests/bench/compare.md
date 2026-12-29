# Speed against other extractors, and memory

`results.md` is written by `bench.mjs` and compares with Readability on Node only. This file is written by hand from the commands below.

## Other extractors

```sh
cargo build --release --locked -j 4 --manifest-path tests/bench/rust/Cargo.toml --target-dir dist/bench-target
npm ci --prefix tests/bench/node
node tests/bench/compare-tools.mjs --bin dist/bleedability.exe --runs 9 --slow-runs 3
```

Every tool reads the same pages and writes article HTML from one process. Runs of the tools take turns. The times include starting the process.

130 pages, 25.7 MB; 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz, win32 10.0.26300, Node v26.15.1

### One process, one input stream, all output to stdout

| Tool | Median ms | Min–max ms | Runs |
|---|---:|---:|---:|
| bleedability --compat | 282 | 275–292 | 9 |
| bleedability | 398 | 388–414 | 9 |
| dom_smoothie | 426 | 418–436 | 9 |
| rs-trafilatura | 1999 | 1973–2038 | 9 |
| readability+linkedom | 2292 | 2226–2367 | 3 |
| readability+jsdom | 10333 | 10221–10548 | 3 |
| defuddle | 10340 | 9976–10419 | 3 |

### One process, one input and one output file per page

| Tool | Median ms | Min–max ms | Runs |
|---|---:|---:|---:|
| bleedability --compat | 278 | 270–292 | 9 |
| bleedability | 324 | 320–330 | 9 |
| dom_smoothie | 497 | 492–518 | 9 |
| rs-trafilatura | 2117 | 2063–2211 | 9 |
| readability+linkedom | 2426 | 2414–2543 | 3 |
| defuddle | 10182 | 10178–10685 | 3 |
| readability+jsdom | 10450 | 10364–10450 | 3 |

- With one stream, both modes are faster than dom_smoothie: the default mode by about 7%, `--compat` by about a third. The default mode runs rules that Readability and dom_smoothie do not have.
- With one file per page, both modes are faster than dom_smoothie. bleedability converts up to four pages at once there; the other tools ran as they come. It also writes a temporary file and renames it, so a stopped run leaves no half-written page. The other tools write in place.
- The tools do not extract the same text, so this says nothing about quality.

## Mixed pages

To time HTML extraction on the 1,497 [WCXB development pages](../accuracy/README.md), build the Rust runner above and run

```sh
node tests/accuracy/fetch.mjs
node tests/bench/compare-tools.mjs --wcxb dist/wcxb --bin dist/bleedability.exe --runs 7
```

Each tool gets the same UTF-8 pages and the same base URL, `https://example.com/a/`. Each page type gets a fresh process and one stream through a pipe. The first pass warms up the tools. Their order reverses on each pass. The total is the median of the per-run sums, including seven process starts per tool. The 130-page test above uses a file for standard input.

The runner counts empty answers and errors separately and measures the HTML written, excluding the stream headers. For dom_smoothie, `GrabFailed` means the tool found no article and counts as empty here. The [accuracy test](../accuracy/README.md) scores that as empty text too, but counts every parser error as a failure.

Use `--limit 20` for the first 20 pages of each type, `--tools bleedability,dom_smoothie,rs-trafilatura` to include a third extractor, or `--old PATH` to time a second bleedability build. The runner reads only the development split.

Result for this build, medians of 7 runs in ms (range), and pages with an empty answer:

| Type | Pages | MB | bleedability | dom_smoothie |
|---|---:|---:|---:|---:|
| article | 793 | 141.3 | 2718 (2594–2756) | 2777 (2644–2871) |
| collection | 117 | 69.9 | 1666 (1604–2629) | 1705 (1515–2122) |
| documentation | 91 | 18.3 | 634 (627–669) | 567 (545–650) |
| forum | 113 | 26.5 | 742 (730–782) | 686 (683–782) |
| listing | 99 | 32.5 | 813 (801–917) | 711 (688–722) |
| product | 119 | 84.9 | 1164 (1154–1195) | 1012 (1004–1083) |
| service | 165 | 43.0 | 1002 (974–1051) | 924 (884–950) |
| **all** | 1497 | 416.5 | 8756 (8666–9691) | 8314 (8182–8846) |
| empty answers | 1497 |  | 11 | 28 |

dom_smoothie is about 5% faster on all pages together. bleedability is ahead by a little on articles and collections, within the spread of the runs, and behind on the other types. It writes about 10% more HTML (39.2 against 35.5 MB) and leaves fewer pages empty.

## Peak memory

Peak working set of one process on Windows, one generated page per run. The rows marked * were measured on the final 0.1.0 code with `node tests/bench/dense.mjs dist/bleedability.exe`; the others are older.

| Input | Size | Peak MB |
|---|---:|---:|
| Tiny page | under 1 KB | 5.5 |
| Largest test page | 1.56 MB | 14.6 |
| Paragraphs of text | 1 MB | 13.7 |
| Paragraphs of text * | 10 MiB | 69 |
| Paragraphs of text | 50 MB | 421 |
| One long text | 10 MB | 75 |
| Many attributes | 10 MB | 435 |
| Only tiny tags | 1 MB | 61 |
| Only tiny tags | 10 MB | 461 |
| Unclosed `<p>` | 10 MB | 485 |
| Nested tables * | 10 MiB | 472 |
| Empty `<b></b>` * | 10 MiB | 483 |
| Unclosed `<p>` with one letter each * | 10 MiB | 805 |
| The same with `--max-nodes 100000`, which rejects it * | 10 MiB | 26 |
| Empty unclosed `<p>` * | 10 MiB | 1108 |

Memory grows in proportion to the input. Ordinary pages need about 8 to 10 times their size, plus about 5 MB. The worst inputs found, pages made only of tiny tags, need about 50 to 110 times their size. These are measurements, not a proven limit.

`--max-nodes` lowers the peak for pages made of tags: the 10 MB page of tiny tags takes 55 MB with `--max-nodes 100000` and 149 MB with `--max-nodes 1000000`. It does not limit attributes: 10 MB of them still takes 435 MB. To cap memory for untrusted input, limit the input size as well.

### Folders

`--dir` converts up to four pages at once, so it needs more memory than one page at a time. `BLOOD_THREADS=1` turns this off.

| Folder | Default | `BLOOD_THREADS=1` |
|---|---:|---:|
| 130 test pages | 28 MiB, 0.32 s | 20 MiB, 0.57 s |
| 24 pages of 1 MiB, only `<b></b>` | 182 MiB, 8.8 s | 57 MiB, 25 s |
| 6 pages of 10 MiB, unclosed `<p>` | 779 MiB, 37 s | 779 MiB, 41 s |
