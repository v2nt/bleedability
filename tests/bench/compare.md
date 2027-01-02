# Speed against other extractors, and memory

`results.md` is written by `bench.mjs` and compares with Readability on Node only. This file is written by hand from the commands below.

## Other extractors

```sh
cargo build --release --locked -j 4 --manifest-path tests/bench/rust/Cargo.toml --target-dir dist/bench-target
npm ci --prefix tests/bench/node
node tests/bench/compare-tools.mjs --bin dist/bleedability.exe --runs 9 --slow-runs 3
```

Every tool reads the same pages and writes article HTML from one process. Runs of the tools take turns. The times include starting the process.

The JavaScript tools use jsdom 31.3.0 or linkedom 0.18.15 with htmlparser2 11.0.0. The runner discards one warm-up pass per tool and output mode.

130 pages, 25.7 MB; 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz, win32 10.0.26300, Node v26.15.1

### One process, one input stream, all output to stdout

| Tool | Median ms | Min–max ms | Runs | Empty | Errors | HTML (KB) |
|---|---:|---:|---:|---:|---:|---:|
| bleedability --compat | 208 | 205–220 | 9 | 0 | 0 | 2826 |
| bleedability | 304 | 302–357 | 9 | 0 | 0 | 2949 |
| dom_smoothie | 411 | 406–440 | 9 | 0 | 0 | 3020 |
| rs-trafilatura | 1949 | 1921–2029 | 9 | 3 | 0 | 2546 |
| readability+linkedom | 2139 | 2121–2153 | 3 | 0 | 0 | 2786 |
| readability+jsdom | 9019 | 8933–9048 | 3 | 0 | 0 | 2826 |
| defuddle | 9723 | 9645–9760 | 3 | 0 | 0 | 1959 |

### One process, one input and one output file per page

| Tool | Median ms | Min–max ms | Runs | Empty | Errors | HTML (KB) |
|---|---:|---:|---:|---:|---:|---:|
| bleedability --compat | 245 | 241–252 | 9 | 0 | 0 | 2826 |
| bleedability | 285 | 282–295 | 9 | 0 | 0 | 2949 |
| dom_smoothie | 479 | 471–484 | 9 | 0 | 0 | 3020 |
| rs-trafilatura | 2026 | 2008–2052 | 9 | 3 | 0 | 2546 |
| readability+linkedom | 2275 | 2248–2288 | 3 | 0 | 0 | 2786 |
| readability+jsdom | 9042 | 8884–9059 | 3 | 0 | 0 | 2826 |
| defuddle | 9842 | 9773–10048 | 3 | 0 | 0 | 1959 |

- In one stream, default mode took 26% less time than dom_smoothie and `--compat` took 49% less. These 130 pages are also the ones the program is profiled on when it is built, so the mixed pages below are the fairer test.
- With one file per page, bleedability converts up to four pages at once. It writes a temporary file and renames it so an interrupted run leaves no half-written page. The other tools write in place. See the [plain-text benchmark](results.md) for the cost of opening newly written files on this PC.
- The tools extract different amounts of HTML. Compare [accuracy](../accuracy/README.md) separately.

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
| article | 793 | 141.3 | 1824 (1798–2023) | 2546 (2524–2701) |
| collection | 117 | 69.9 | 1152 (1141–1207) | 1435 (1403–1665) |
| documentation | 91 | 18.3 | 442 (435–528) | 498 (494–516) |
| forum | 113 | 26.5 | 522 (510–622) | 662 (654–707) |
| listing | 99 | 32.5 | 642 (639–663) | 673 (669–696) |
| product | 119 | 84.9 | 835 (834–852) | 976 (970–985) |
| service | 165 | 43.0 | 643 (641–654) | 862 (856–885) |
| **all** | 1497 | 416.5 | 6131 (6044–6268) | 7783 (7634–7911) |
| empty answers | 1497 |  | 10 | 28 |

bleedability took 21% less time overall and led on every page type, from 5% less on listings to 28% less on articles. None of these pages are in the build profile. bleedability wrote about 14% more HTML (40.5 against 35.5 MB) and left fewer pages empty.

## Peak memory

Peak working set of one process on Windows, one generated page per run. The rows marked * were measured on the final 0.1.0 code with `node tests/bench/dense.mjs dist/bleedability.exe`; the others are older.

| Input | Size | Peak MB |
|---|---:|---:|
| Tiny page | under 1 KB | 5.5 |
| Largest test page | 1.56 MB | 14.6 |
| Paragraphs of text | 1 MB | 13.7 |
| Paragraphs of text * | 10 MiB | 66 |
| Paragraphs of text | 50 MB | 421 |
| One long text | 10 MB | 75 |
| Many attributes | 10 MB | 435 |
| Only tiny tags | 1 MB | 61 |
| Only tiny tags | 10 MB | 461 |
| Unclosed `<p>` | 10 MB | 485 |
| Nested tables * | 10 MiB | 395 |
| Empty `<b></b>` * | 10 MiB | 209 |
| Unclosed `<p>` with one letter each * | 10 MiB | 768 |
| The same with `--max-nodes 100000`, which rejects it * | 10 MiB | 25 |
| Empty unclosed `<p>` * | 10 MiB | 556 |

Memory grows in proportion to the input. Ordinary pages need about 8 to 10 times their size, plus about 5 MB. The worst inputs found, pages made only of tiny tags, need about 20 to 80 times their size. These are measurements, not a proven limit.

`--max-nodes` lowers the peak for pages made of tags: the 10 MB page of tiny tags takes 55 MB with `--max-nodes 100000` and 149 MB with `--max-nodes 1000000`. It does not limit attributes: 10 MB of them still takes 435 MB. To cap memory for untrusted input, limit the input size as well.

### Folders

`--dir` converts up to four pages at once, so it needs more memory than one page at a time. `BLOOD_THREADS=1` turns this off. This table was measured on an earlier 0.1.0 build.

| Folder | Default | `BLOOD_THREADS=1` |
|---|---:|---:|
| 130 test pages | 28 MiB, 0.32 s | 20 MiB, 0.57 s |
| 24 pages of 1 MiB, only `<b></b>` | 182 MiB, 8.8 s | 57 MiB, 25 s |
| 6 pages of 10 MiB, unclosed `<p>` | 779 MiB, 37 s | 779 MiB, 41 s |
