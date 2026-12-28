# bleedability

Extracts the readable article from an HTML page as Markdown, HTML, text or JSON. It is a port of [Mozilla Readability](https://github.com/mozilla/readability) 0.6.0 to [Blood](https://github.com/anomalyco/blood): one small native binary, no Node and no browser DOM.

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

## Options

| Flag | Meaning |
|---|---|
| `[FILE]` | Input file; stdin when absent or `-` |
| `--url <base>` | Base URL for relative links and images |
| `--format <f>` | `md` (default), `html`, `text` or `json` |
| `--out <path>` | Write to a file, or a directory with `--dir` |
| `--dir <inDir>` | Convert every `.html`, `.htm` and `.xhtml` file below a directory |
| `--char-threshold <n>` | Minimum article length (default 500) |
| `--no-images` | Omit images |
| `--metadata-only` | Metadata JSON without the body |
| `--strict` | Exit 1, with nothing on stdout, if there is no readable article |

Exit codes: 0 success, 1 I/O error or no article with `--strict`, 2 invalid arguments.

## Parity with Readability

Measured on Readability's own 130 test pages against snapshots from Readability 0.6.0 with jsdom ([report.json](tests/oracle/report.json)):

| Metric | Result |
|---|---:|
| Crashes | 0 / 130 |
| Mean / median token F1 | 1.000 / 1.000 |
| Title, byline and site name match | 100% each |

These pages guided the port, so they are not an independent sample. [mutate.mjs](tests/oracle/mutate.mjs) therefore deletes, moves and damages tags at random and compares the result with the live library. Across three seeds (2,340 mutated pages) there were no crashes and 99.6% matched on every compared field. Text F1 ignores markup differences: about 92% of the same pages also had identical HTML after normalisation, and most of the rest have no reference article.

## Benchmarks

Intel Core i7-11800H, 32 GiB RAM, Windows 11, Node 24.20.0, hyperfine 2.0.0. Full output: [results.md](tests/bench/results.md).

| Run | bleedability | Readability + jsdom on Node | Ratio |
|---|---:|---:|---:|
| One page (`wikipedia`), including start-up | 17.6 ms | 872 ms | 49x |
| 130 pages in one process | 1.11 s | 10.86 s | 9.8x |
| Peak memory, one page | 7.5 MiB | 161 MiB | 21x |

The binary is 0.86 MB. Reproduce with `tests/bench/bench.ps1` (Windows) or `tests/bench/bench.sh` (Linux, macOS).

## Untrusted input

Scripts, event handlers, and `javascript:` and similar URLs are removed from HTML output, and Markdown output escapes text that would become markup. This is stricter than Readability, which leaves sanitising to the caller. Still use a Content-Security-Policy or a dedicated sanitiser when you show pages from strangers.

## Known gaps

- **HTML parsing:** framesets are unsupported; `select` and quirks-mode rules are simplified; elements nested over 512 deep are flattened, and formatting elements over 24 deep are not reopened; `<template>` content is dropped. Text misplaced inside a table goes before it, as the HTML standard says, while jsdom puts it after.
- **Hostile nesting:** `_cleanConditionally` stops testing candidates after 2 million node visits per call, so extremely nested pages may keep blocks Readability would remove. No test page comes near it. The slowest hostile test takes several seconds.
- **URLs:** non-ASCII host names are not converted to punycode, and IP addresses are not normalised.
- **Output differences:** comments are dropped, a leading byte order mark is removed, `<` and `>` are escaped in attributes, and a newline that starts a `<pre>` is preserved with an extra one, as HTML requires.
- **Markdown and text:** complex and merged-cell tables are flattened, tables over 64 columns become plain blocks, list indentation stops at 12 levels, SVG is dropped, and a link or emphasis around a code block is not applied to it.
- **Batch mode:** `--dir` lists folders with the standard library, not Blood's `walk` package, which needs foreign-function access. Inputs whose output names differ only by case are reported and skipped.

## Tests

```sh
blood check && blood lint --dead && blood test
blood test bleedability.extract_tests --fuzz 30s
npm ci --prefix tests/oracle && npm ci --prefix tests/markdown
node tests/oracle/compare.mjs --bin dist/bleedability --fixtures tests/fixtures/test-pages --oracle tests/oracle/snapshots --min-f1 0.90
node tests/oracle/mutate.mjs --bin dist/bleedability --fixtures tests/fixtures/test-pages
node tests/hostile/hostile.mjs --bin dist/bleedability
node tests/markdown/roundtrip.mjs --bin dist/bleedability --min-text-f1 0.99
```

## Licence

MIT, see [LICENSE](LICENSE). Readability is Apache-2.0; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
