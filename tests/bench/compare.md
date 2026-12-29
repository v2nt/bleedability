# Speed against other extractors, and memory

`results.md` is written by `bench.mjs` and compares with Readability on Node only. This file is written by hand from the commands below.

## Other extractors

```sh
cargo build --release --locked -j 4 --manifest-path tests/bench/rust/Cargo.toml --target-dir dist/bench-target
npm ci --prefix tests/bench/node
node tests/bench/compare-tools.mjs --bin dist/bleedability.exe --runs 9 --slow-runs 3
```

Every tool reads the same pages and writes article HTML from one process. Runs of the tools take turns. The times include starting the process.

130 pages, 25.7 MB; 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz, win32 10.0.26300, Node v24.20.0

### One process, one input stream, all output to stdout

| Tool | Median ms | Min–max ms | Runs |
|---|---:|---:|---:|
| bleedability --compat | 283 | 281–284 | 9 |
| bleedability | 393 | 392–401 | 9 |
| dom_smoothie | 416 | 412–419 | 9 |
| rs-trafilatura | 1923 | 1921–1932 | 9 |
| readability+linkedom | 2525 | 2525–2526 | 3 |
| readability+jsdom | 10327 | 10175–10330 | 3 |
| defuddle | 10429 | 10366–10436 | 3 |

### One process, one input and one output file per page

| Tool | Median ms | Min–max ms | Runs |
|---|---:|---:|---:|
| bleedability --compat | 272 | 268–278 | 9 |
| bleedability | 317 | 313–323 | 9 |
| dom_smoothie | 478 | 476–482 | 9 |
| rs-trafilatura | 2006 | 1998–2053 | 9 |
| readability+linkedom | 2627 | 2610–2639 | 3 |
| readability+jsdom | 10357 | 10331–10517 | 3 |
| defuddle | 10545 | 10506–10561 | 3 |

- With one stream, both modes are faster than dom_smoothie: the default mode by about 5%, `--compat` by about a third. The default mode runs rules that Readability and dom_smoothie do not have.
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

## Peak memory

Peak working set of one process on Windows, one generated page per run. The rows marked * were measured on the build of 2026-12-28; the others are older.

| Input | Size | Peak MB |
|---|---:|---:|
| Tiny page | under 1 KB | 5.5 |
| Largest test page | 1.56 MB | 14.6 |
| Paragraphs of text | 1 MB | 13.7 |
| Paragraphs of text | 10 MB | 89 |
| Paragraphs of text | 50 MB | 421 |
| One long text | 10 MB | 75 |
| Nested tables | 10 MB | 256 |
| Many attributes | 10 MB | 435 |
| Only tiny tags | 1 MB | 61 |
| Only tiny tags | 10 MB | 461 |
| Unclosed `<p>` | 10 MB | 485 |
| Unclosed `<p>` with one letter each * | 10 MB | 898 |

Memory grows in proportion to the input. Ordinary pages need about 8 to 10 times their size, plus about 5 MB. The worst inputs found, pages made only of tiny tags, need about 50 to 90 times their size. These are measurements, not a proven limit.

`--max-nodes` lowers the peak for pages made of tags: the 10 MB page of tiny tags takes 55 MB with `--max-nodes 100000` and 149 MB with `--max-nodes 1000000`. It does not limit attributes: 10 MB of them still takes 435 MB. To cap memory for untrusted input, limit the input size as well.

### Folders

`--dir` converts up to four pages at once, so it needs more memory than one page at a time. `BLOOD_THREADS=1` turns this off.

| Folder | Default | `BLOOD_THREADS=1` |
|---|---:|---:|
| 130 test pages | 30 MiB, 0.28 s | 20 MiB, 0.47 s |
| 24 pages of 1 MB, only tiny tags | 249 MiB, 8.6 s | 79 MiB, 23 s |
| 6 pages of 10 MB, unclosed `<p>` | 869 MiB, 34 s | 869 MiB, 34 s |
