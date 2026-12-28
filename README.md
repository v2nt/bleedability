# bleedability

Extracts the readable article from an HTML page as Markdown, HTML, text or JSON. It is a port of [Mozilla Readability](https://github.com/mozilla/readability) (main at [`ab4027a`](https://github.com/mozilla/readability/commit/ab4027a8b37669745016869a37a504727992b2ba), newer than 0.6.0) to [Blood](https://github.com/anomalyco/blood): one small native binary, no Node and no browser DOM.

## Quickstart

```sh
bleedability page.html                                   # Markdown to stdout
curl -sL https://example.com/post | bleedability --url https://example.com/post --format json
bleedability --dir pages --out articles --format html    # whole folder
```

Build from source with Blood 0.0.25 and clang:

```sh
blood pkg fetch
blood build bleedability.main -o dist/bleedability       # add .exe on Windows
```

## Two modes

- **Default:** Readability's algorithm plus fixes for problems reported in its issues and pull requests, such as lost headings, footnotes, captions and introductions, better bylines, and declarative shadow DOM.
- **`--compat`:** what Readability itself returns, without those fixes. Use it when results must match Firefox Reader View or an existing Readability pipeline.

Default mode also has rules that come from no upstream report:

- **Titles:** half of a short title is used alone only when a main heading confirms that it names the article and not the site.
- **Bylines:** a signature in the footer of a post is read, and a name after "by" that finishes a sentence stays in the text.
- **Excerpts:** a paragraph made mostly of links is not used as the excerpt.
- **Short posts:** a complete short post is kept as it is, where Readability retries with looser rules and can pull in menus.
- **Captions:** a caption repeated across a gallery is shown once.
- **Broken markup:** the article is still found when unclosed font tags wrap a list around the page.

[docs/upstream-status.md](docs/upstream-status.md) lists every upstream issue and every open or unmerged pull request, with what was done about it.

## Options

| Flag | Meaning |
|---|---|
| `[FILE]` | Input file; stdin when absent or `-` |
| `--url <base>` | Base URL for relative links and images. Without it, links within the page become plain text in Markdown |
| `--charset <label>` | The encoding from the page's HTTP header. Like a browser, it wins over everything but a byte order mark. Without it: byte order mark, valid UTF-8, the page's own `<meta>`, then windows-1252 |
| `--stream` | Answer many pages in one process, see [Many pages](#many-pages) |
| `--format <f>` | `md` (default), `html`, `text` or `json` |
| `--out <path>` | Write to a file, or a directory with `--dir` |
| `--dir <inDir>` | Convert every `.html`, `.htm` and `.xhtml` file below a directory. Links to such files are converted; linked directories are not entered |
| `--char-threshold <n>` | Article length, in UTF-16 units, below which extraction retries with looser rules (default 500, also for 0). It is not a minimum: a shorter article is still returned |
| `--no-images` | Omit images, including SVG, posters and image-only figures |
| `--metadata-only` | Metadata JSON without the body. It still runs the full extraction, so the fields are the same |
| `--strict` | Exit 1, with nothing on stdout, if there is no readable article or the output would be empty |
| `--no-clobber` | Fail instead of replacing an existing output file |
| `--manifest <path>` | With `--dir`, write JSON listing `written`, `failed` and `skipped` files |
| `--max-bytes <n>`, `--max-nodes <n>`, `--max-elements <n>` | Refuse larger inputs (default 0, unlimited). `--max-elements` is Readability's `maxElemsToParse` |
| `--compat` | Reproduce Readability, without the fixes added here |
| `--check` | Print `true` or `false`: does the page look like an article? With `--compat`, a port of `isProbablyReaderable`; by default it also answers false for index pages of teaser cards and link lists. Exit code 1 when false. Not with `--dir` |
| `--check-min-length <n>`, `--check-min-score <x>` | `minContentLength` (default 140) and `minScore` (default 20) for `--check` |
| `--top-candidates <n>` | `nbTopCandidates` (default 5) |
| `--link-density-modifier <x>` | `linkDensityModifier` (default 0) |
| `--keep-classes`, `--keep-class <name>` | `keepClasses`; `classesToPreserve`, repeatable |
| `--video-host <host>` | Also keep embeds from this host, repeatable. Replaces `allowedVideoRegex` |
| `--no-json-ld` | `disableJSONLD` |

Exit codes: 0 success; 1 I/O error, exceeded limit, binary input such as PDF, a FIFO or device as an output, skipped input (including linked directories and broken links), colliding input, no article with `--strict`, or `false` from `--check`; 2 invalid arguments, including an `--out` that is the input file.

Existing output files are replaced unless you pass `--no-clobber`. Warnings go to stderr: unsupported or lossy character sets, and any internal limit that may have changed the result.

`--format json` prints one object:

| Field | Type |
|---|---|
| `ok` | boolean; false when there is no article text |
| `textContent`, `content` (HTML), `markdown` | string |
| `title`, `excerpt`, `byline`, `siteName`, `image` (lead image URL), `publishedTime`, `lang`, `dir` | string or null |
| `length` | number, UTF-16 units of `textContent` |
| `readingTimeMin` | number |

## Many pages

For a folder of files use `--dir`. To call it from another program, start it once with `--stream` and write one request after another to its stdin:

```
LENGTH [URL [CHARSET]]\n     length of the page in bytes; use - for no URL
<LENGTH bytes of HTML>
```

It answers each request in order on stdout:

```
ok LENGTH\n                  or: error LENGTH\n
<LENGTH bytes of output>       <LENGTH bytes saying why>
```

The other options apply to every page. A page that fails gets an `error` answer and the stream goes on. A request line it cannot read ends the process with exit code 1. Close stdin to finish. Read answers while you write: if both sides only write, the pipes fill up and both wait. [stream.mjs](tests/bench/stream.mjs) is a 50-line Node client.

## Parity with Readability

These figures are for `--compat`. Measured on Readability's own 130 test pages against snapshots made by running commit `ab4027a` with jsdom ([report.json](tests/oracle/report.json)):

| Metric | Result |
|---|---:|
| Crashes | 0 / 130 |
| Mean / median token F1 | 1.000 / 1.000 |
| Title, byline and site name match | 100% each |
| Identical text, identical simplified HTML structure | 130 / 130 each |

The comparison allows for the elements and attributes this tool removes for safety. The snapshots come from running Readability, and they agree with its checked-in expectations on every page. `--check` also gives the expected answer on all 130, in both modes.

These pages guided the port, so they are not an independent sample. [mutate.mjs](tests/oracle/mutate.mjs) therefore damages the same pages at random and compares the result with the live library. In the recorded run (seeds 73 and 404, three rounds each, [mutation-report.json](tests/oracle/mutation-report.json)):

- 780 comparisons, 755 of them on distinct changed inputs, with no crashes.
- 773 (99.1%) matched on every text and metadata field. The other seven differ because jsdom places stray table text after the table, where the HTML standard places it before.
- 718 of the 729 pages with a reference article (98.5%) also had the same normalised HTML.

A third check used 306 live pages linked from upstream issues, which played no part in the original port. `--compat` returned the same text as Readability with jsdom on all 306. Metadata differed only where Readability returns null and this tool an empty value, or the reverse. Those pages are not in the repository, because they belong to their publishers.

**Default mode** differs from Readability on purpose. On the 130 test pages its mean token F1 against Readability is 0.9983 and 108 pages have identical text; the largest difference is a comment thread it leaves out. Across all 451 saved pages, 195 differ in some field and 115 in text. Two independent reviews read the 172 pages that differed at the time and judged 125 better, 38 neutral, 7 mixed and 2 worse. A third review read 44 pages changed by later work and judged 34 better, 2 neutral, 8 mixed and none worse; the three defects it found are fixed.

**Against text marked by people**, scored the way the Article Extraction Benchmark does it: runs of four words are compared, match rates are averaged over the pages, and one F1 is taken from them. Higher is better:

| Set | Pages | Readability | Default mode | Pages better / worse |
|---|---:|---:|---:|---:|
| Webis web content extraction set | 3,870 | 0.8841 | 0.8879 | 350 / 230 |
| Article Extraction Benchmark | 181 | 0.9425 | 0.9429 | 9 / 14 |

The plain mean of the F1 of each page is lower and shows the same order: 0.8548 against 0.8601 on the first set and 0.9374 against 0.9381 on the second. The second set is one of the seven parts of the first. Pages count as better or worse when their F1 moves by more than 0.001.

These pages were used while tuning, so they are not an unseen test, and the lead is small. On the Article Extraction Benchmark more pages got slightly worse than better, mostly because default mode keeps photos and captions the marked text leaves out. On the larger set, a change over 0.1 F1 went our way on 54 pages and against us on 9.

Readability scores higher on two of the seven parts of that set. In `cetd` (0.9066 against 0.9054), 122 of the 123 pages where default mode scores lower are ones where it removes the "[edit]" links from Wikipedia headings, which the marked text includes. In `cleanportaleval` (0.9251 against 0.9242) four pages score lower and none higher. Most of the big losses elsewhere are short posts whose marked text counts reader comments as content.

On the same 3,870 pages `--compat` gives the same text as Readability on jsdom for 3,859. Of the other 11, 9 match once jsdom's handling of loose table text (see Known gaps) is corrected, and 2 differ by a space.

Not ported from Readability's API: `serializer`, `visibilityChecker` and `debug`, which take JavaScript functions or browser logging, regular expressions for video hosts, and working on an existing DOM.

## Benchmarks

Medians on an Intel Core i7-11800H, 32 GiB RAM, Windows 11, Node 24.20.0. Both sides emit plain text only. Spread and first-run times are in [results.md](tests/bench/results.md).

| Run | bleedability | Readability + jsdom | Ratio |
|---|---:|---:|---:|
| 244 KB page, new process | 20.5 ms | 874 ms | 43x |
| 15 KB article, new process | 7.7 ms | 616 ms | 80x |
| 756 B article, new process | 7.0 ms | 624 ms | 90x |
| 15 KB article, both already running | 0.82 ms | 7.3 ms | 9x |
| 756 B article, both already running | 0.12 ms | 3.2 ms | 27x |
| 130 pages, one process | 1.00 s | 11.0 s | 11x |
| Peak memory, 244 KB page | 7.1 MiB | 153 MiB | 22x |
| Peak memory, 130 pages | 16 MiB | 1,311 MiB | 80x |

Most of the single-page gap is Node starting up. The "already running" rows leave that out: Readability in a warm Node process against one open [`--stream`](#many-pages) process, called from Node through a pipe with the small client in [stream.mjs](tests/bench/stream.mjs). Starting a new process for each small article is slower than a warm Node.

The first batch run over newly written files took 11.4 s: Windows Defender scans each new HTML file the first time a program opens it, about 50 ms a file, and `cat` and `type` pay the same. The binary is 1.6 MiB, of which the character set and host name tables are about 0.4 MiB. The runs use default mode. Reproduce with `tests/bench/bench.ps1` (Windows) or `tests/bench/bench.sh` (macOS, Linux; not yet run on Linux).

## Untrusted input

Scripts, event handlers, and `javascript:` and similar URLs are removed from HTML output, and Markdown output escapes text that would become markup. This is not a complete sanitiser. When you show pages from strangers, pass the HTML, or the HTML rendered from Markdown, through a dedicated sanitiser, and add a Content-Security-Policy as a second layer.

Embedded videos, iframes and remote images can remain and will contact their hosts when displayed. `--no-images` does not prevent that for other embeds, so it is not a privacy control. For services, set `--max-bytes`, `--max-nodes` and a process timeout.

## Known gaps

- **Articles in pieces:** default mode joins the parts of an article built from unlike blocks when they hold most of the page's prose; other split articles may still lose a part. For 75 upstream issues the reported page is gone or was never named, so they could not be checked; see [docs/upstream-status.md](docs/upstream-status.md). Gists and Medium embeds become links, because their content is not in the page.
- **Clutter:** default mode keeps some text Readability drops. Known cases are card adverts, a promotional FAQ, a call to action around an email form, and a "next article" headline. A sidebar next to the article can be joined to it when its class name looks like content, such as `content-3`.
- **HTML parsing:** framesets are unsupported; `select` and quirks-mode rules are simplified; elements nested over 512 deep are flattened, and formatting elements over 24 deep are not reopened; `<template>` content is dropped. Text misplaced inside a table goes before it, as the HTML standard says, while jsdom puts it after.
- **Hostile nesting:** clean-up stops testing candidates after 2 million node visits, so extremely nested pages may keep blocks Readability would remove; a warning says so. No test page comes near it. The slowest hostile test takes 5 to 11 seconds.
- **Memory:** input is read whole, not streamed.
- **Character sets:** every encoding of the WHATWG standard is decoded. Without `--charset`, input that is valid UTF-8 is read as UTF-8 whatever the page declares, and a `<meta>` further than 1 MB into the page is not looked for.
- **URLs:** a page `<base>` over 2,048 bytes is ignored.
- **Output differences:** comments are dropped, a leading byte order mark is removed, `<` and `>` are escaped in attributes, and a newline that starts a `<pre>` is preserved with an extra one, as HTML requires.
- **Markdown and text:** tables with merged cells or block content become a list per row, and links inside code are listed after it. Tables over 64 columns become plain blocks, list indentation stops at 12 levels, and SVG keeps only its text. Reading time is too low for scripts without spaces, such as Thai.
- **Batch mode:** `--dir` lists folders with the standard library, not Blood's `walk` package, which needs foreign-function access. Inputs that would share an output name, and folders nested too deeply, are reported and give exit code 1. When the file system treats two output names as one (`straße` and `STRASSE` on macOS), the first is kept and the later input is reported.
- **Files:** `--no-clobber` writes directly, so a crash can leave a partial file. `bleedability < a.html --out a.html` is not detected. An output path that is a symbolic link to another file is replaced by a regular file; the target is not written. A read-only file can be replaced.
- **Not tested:** the CI workflow, ARM Linux and Intel Macs. Linux was tested on x86_64 only, with Ubuntu 22.04 under WSL2. Concurrent `--no-clobber` runs have been tested on macOS arm64 only.

## Tests

```sh
blood check && blood lint --dead && blood test
blood test bleedability.extract_tests --fuzz 30s
npm ci --prefix tests/oracle && npm ci --prefix tests/markdown
node tests/oracle/compare.mjs --bin dist/bleedability --fixtures tests/fixtures/test-pages --oracle tests/oracle/snapshots --min-f1 0.90 --min-median 0.95 --min-title 85 --exact-text
for i in 0 1 2 3; do node tests/oracle/mutate.mjs --bin dist/bleedability --fixtures tests/fixtures/test-pages --rounds 3 --seed 73 --shard $i/4 --min-exact 95 || break; done # four parts: one run can exceed Node's 2 GB heap
node tests/oracle/compare.mjs --bin dist/bleedability --fixtures tests/fixtures/test-pages --oracle tests/oracle/snapshots --mode default --min-f1 0.99 --min-median 0.99 --min-title 95
node tests/cli/cli.mjs --bin dist/bleedability
node tests/cli/charsets.mjs dist/bleedability
node tests/hostile/hostile.mjs --bin dist/bleedability
node tests/markdown/roundtrip.mjs --bin dist/bleedability --min-text-f1 0.99
```

## Licence

MIT, see [LICENSE](LICENSE). Readability is Apache-2.0; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
