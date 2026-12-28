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
| bleedability --compat | 342 | 334–367 | 9 |
| dom_smoothie | 417 | 409–452 | 9 |
| bleedability | 492 | 486–555 | 9 |
| rs-trafilatura | 2016 | 1944–2134 | 9 |
| readability+linkedom | 2756 | 2676–2948 | 3 |
| readability+jsdom | 10976 | 10941–11231 | 3 |
| defuddle | 11598 | 11310–12576 | 3 |

### One process, one input and one output file per page

| Tool | Median ms | Min–max ms | Runs |
|---|---:|---:|---:|
| dom_smoothie | 492 | 481–530 | 9 |
| bleedability --compat | 600 | 579–653 | 9 |
| bleedability | 760 | 735–878 | 9 |
| rs-trafilatura | 2176 | 2091–2365 | 9 |
| readability+linkedom | 2813 | 2802–2830 | 3 |
| readability+jsdom | 11256 | 11041–11758 | 3 |
| defuddle | 11390 | 11306–12695 | 3 |

- With one stream, `--compat` is faster than dom_smoothie, and the default mode is slower. The default mode runs rules that Readability and dom_smoothie do not have.
- With one file per page, both modes are slower than dom_smoothie. bleedability writes a temporary file and renames it, so a stopped run leaves no half-written page. The other tools write in place.
- The tools do not extract the same text, so this says nothing about quality.

## Peak memory

Peak working set of one process on Windows, one generated page per run.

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

Memory grows in proportion to the input. Ordinary pages need about 8 to 10 times their size, plus about 5 MB. The worst inputs found, pages made only of tiny tags, need about 50 times their size, and 61 times at 1 MB. These are measurements, not a proven limit.

`--max-nodes` lowers the peak for pages made of tags: the 10 MB page of tiny tags takes 55 MB with `--max-nodes 100000` and 149 MB with `--max-nodes 1000000`. It does not limit attributes: 10 MB of them still takes 435 MB. To cap memory for untrusted input, limit the input size as well.
