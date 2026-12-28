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

[docs/upstream-status.md](docs/upstream-status.md) lists every upstream issue and every open or unmerged pull request, with what was done about it, including those that are not fixed.

## Options

| Flag | Meaning |
|---|---|
| `[FILE]` | Input file; stdin when absent or `-` |
| `--url <base>` | Base URL for relative links and images. Without it, links within the page become plain text in Markdown |
| `--format <f>` | `md` (default), `html`, `text` or `json` |
| `--out <path>` | Write to a file, or a directory with `--dir` |
| `--dir <inDir>` | Convert every `.html`, `.htm` and `.xhtml` file below a directory |
| `--char-threshold <n>` | Article length, in UTF-16 units, below which extraction retries with looser rules (default 500, also for 0). It is not a minimum: a shorter article is still returned |
| `--no-images` | Omit images, including SVG, posters and image-only figures |
| `--metadata-only` | Metadata JSON without the body. It still runs the full extraction, so the fields are the same |
| `--strict` | Exit 1, with nothing on stdout, if there is no readable article or the output would be empty |
| `--no-clobber` | Fail instead of replacing an existing output file |
| `--manifest <path>` | With `--dir`, write JSON listing `written`, `failed` and `skipped` files |
| `--max-bytes <n>`, `--max-nodes <n>`, `--max-elements <n>` | Refuse larger inputs (default 0, unlimited). `--max-elements` is Readability's `maxElemsToParse` |
| `--compat` | Reproduce Readability, without the fixes added here |
| `--check` | Print `true` or `false`: does the page look like an article? A port of `isProbablyReaderable`; exit code 1 when false. Not with `--dir` |
| `--check-min-length <n>`, `--check-min-score <x>` | `minContentLength` (default 140) and `minScore` (default 20) for `--check` |
| `--top-candidates <n>` | `nbTopCandidates` (default 5) |
| `--link-density-modifier <x>` | `linkDensityModifier` (default 0) |
| `--keep-classes`, `--keep-class <name>` | `keepClasses`; `classesToPreserve`, repeatable |
| `--video-host <host>` | Also keep embeds from this host, repeatable. Replaces `allowedVideoRegex` |
| `--no-json-ld` | `disableJSONLD` |

Exit codes: 0 success; 1 I/O error, exceeded limit, binary input such as PDF, skipped or colliding input, no article with `--strict`, or `false` from `--check`; 2 invalid arguments, including an `--out` that is the input file.

Existing output files are replaced unless you pass `--no-clobber`. Warnings go to stderr: unsupported or lossy character sets, and any internal limit that may have changed the result.

`--format json` prints one object:

| Field | Type |
|---|---|
| `ok` | boolean; false when there is no article text |
| `textContent`, `content` (HTML), `markdown` | string |
| `title`, `excerpt`, `byline`, `siteName`, `image` (lead image URL), `publishedTime`, `lang`, `dir` | string or null |
| `length` | number, UTF-16 units of `textContent` |
| `readingTimeMin` | number |

## Parity with Readability

These figures are for `--compat`. Measured on Readability's own 130 test pages against snapshots made by running commit `ab4027a` with jsdom ([report.json](tests/oracle/report.json)):

| Metric | Result |
|---|---:|
| Crashes | 0 / 130 |
| Mean / median token F1 | 1.000 / 1.000 |
| Title, byline and site name match | 100% each |
| Identical text, identical simplified HTML structure | 130 / 130 each |

The comparison allows for the elements and attributes this tool removes for safety. The snapshots come from running Readability, and they agree with its checked-in expectations on every page. `--check` also gives the expected answer on all 130.

These pages guided the port, so they are not an independent sample. [mutate.mjs](tests/oracle/mutate.mjs) therefore damages the same pages at random and compares the result with the live library. In the recorded run (seeds 73 and 404, three rounds each, [mutation-report.json](tests/oracle/mutation-report.json)):

- 780 comparisons, 755 of them on distinct changed inputs, with no crashes.
- 773 (99.1%) matched on every text and metadata field. The other seven differ because jsdom places stray table text after the table, where the HTML standard places it before.
- 718 of the 729 pages with a reference article (98.5%) also had the same normalised HTML.

A third check used 306 live pages linked from upstream issues, which played no part in the original port. `--compat` returned the same text as Readability with jsdom on all 306. Metadata differed only where Readability returns null and this tool an empty value, or the reverse. Those pages are not in the repository, because they belong to their publishers.

**Default mode** differs from Readability on purpose. On the 130 test pages its mean token F1 against Readability is DEFF1 and DEFX pages have identical text. There is no reference for "better", so the changes were judged by reading the differences on DEFC changed pages out of 451. The judgement was one review, not a study with human raters.

Not ported from Readability's API: `serializer`, `visibilityChecker` and `debug`, which take JavaScript functions or browser logging, regular expressions for video hosts, and working on an existing DOM.

## Benchmarks

Medians on an Intel Core i7-11800H, 32 GiB RAM, Windows 11, Node 24.20.0. Both sides emit plain text only. Spread and first-run times are in [results.md](tests/bench/results.md).

| Run | bleedability | Readability + jsdom | Ratio |
|---|---:|---:|---:|
| 244 KB page, new process | 18.9 ms | 1,053 ms | 56x |
| 15 KB article, new process | 9.4 ms | 713 ms | 76x |
| 756 B article, new process | 8.9 ms | 709 ms | 79x |
| 130 pages, one process | 0.89 s | 13.2 s | 15x |
| Peak memory, 244 KB page | 7.5 MiB | 159 MiB | 21x |
| Peak memory, 130 pages | 16 MiB | 1,324 MiB | 82x |

Most of the single-page gap is Node starting up. In a Node process that is already warm, Readability takes 3.9 ms for the 756 B article and 9.2 ms for the 15 KB one, so starting this binary for each small article is slower or no faster.

The first batch run took 15.5 s against 14.2 s for Node, far slower than later runs; the cause was not investigated. The binary is 0.93 MiB. Reproduce with `tests/bench/bench.ps1` (Windows) or `tests/bench/bench.sh` (Linux, macOS; not yet run there).

## Untrusted input

Scripts, event handlers, and `javascript:` and similar URLs are removed from HTML output, and Markdown output escapes text that would become markup. This is not a complete sanitiser. When you show pages from strangers, pass the HTML, or the HTML rendered from Markdown, through a dedicated sanitiser, and add a Content-Security-Policy as a second layer.

Embedded videos, iframes and remote images can remain and will contact their hosts when displayed. `--no-images` does not prevent that for other embeds, so it is not a privacy control. For services, set `--max-bytes`, `--max-nodes` and a process timeout.

## Known gaps

- **Articles in pieces:** SPLITGAP
- **Clutter:** default mode keeps some text Readability drops. Known cases are a comment thread, a magazine menu and card adverts, on pages where Readability finds almost nothing.
- **HTML parsing:** framesets are unsupported; `select` and quirks-mode rules are simplified; elements nested over 512 deep are flattened, and formatting elements over 24 deep are not reopened; `<template>` content is dropped. Text misplaced inside a table goes before it, as the HTML standard says, while jsdom puts it after.
- **Hostile nesting:** clean-up stops testing candidates after 2 million node visits, so extremely nested pages may keep blocks Readability would remove; a warning says so. No test page comes near it. The slowest hostile test takes 5 to 9 seconds.
- **Memory:** input is read whole, not streamed.
- **Character sets:** UTF-8, UTF-16, Windows-1252, ISO-8859-15 and Windows-1251 are decoded; others give a warning. Input that is valid UTF-8 is read as UTF-8 whatever the page declares.
- **URLs:** non-ASCII host names are not converted to punycode, and IP addresses are not normalised. A page `<base>` over 2,048 bytes is ignored.
- **Output differences:** comments are dropped, a leading byte order mark is removed, `<` and `>` are escaped in attributes, and a newline that starts a `<pre>` is preserved with an extra one, as HTML requires.
- **Markdown and text:** tables with merged cells or block content become a list per row, and links inside code are listed after it. Tables over 64 columns become plain blocks, list indentation stops at 12 levels, and SVG keeps only its text. Reading time is too low for scripts without spaces, such as Thai.
- **Batch mode:** `--dir` lists folders with the standard library, not Blood's `walk` package, which needs foreign-function access. Inputs that would share an output name, and folders nested too deeply, are reported and give exit code 1.
- **Files:** `--no-clobber` writes directly, so a crash can leave a partial file. `bleedability < a.html --out a.html` is not detected.
- **Not tested:** Linux and macOS, the CI workflow, symlinked paths, and concurrent `--no-clobber` runs.

## Tests

```sh
blood check && blood lint --dead && blood test
blood test bleedability.extract_tests --fuzz 30s
npm ci --prefix tests/oracle && npm ci --prefix tests/markdown
node tests/oracle/compare.mjs --bin dist/bleedability --fixtures tests/fixtures/test-pages --oracle tests/oracle/snapshots --min-f1 0.90 --min-median 0.95 --min-title 85 --exact-text
node tests/oracle/mutate.mjs --bin dist/bleedability --fixtures tests/fixtures/test-pages --rounds 3 --seed 73 --min-exact 95
node tests/oracle/compare.mjs --bin dist/bleedability --fixtures tests/fixtures/test-pages --oracle tests/oracle/snapshots --mode default --min-f1 0.99 --min-median 0.99 --min-title 95
node tests/cli/cli.mjs --bin dist/bleedability
node tests/hostile/hostile.mjs --bin dist/bleedability
node tests/markdown/roundtrip.mjs --bin dist/bleedability --min-text-f1 0.99
```

## Licence

MIT, see [LICENSE](LICENSE). Readability is Apache-2.0; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
