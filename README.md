<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/logo-light.svg">
    <img alt="bleedability" src="docs/assets/logo-light.svg" width="352">
  </picture>
</p>

<p align="center">
  Extracts the readable article from an HTML page as Markdown, HTML, text, or JSON.<br>
  A 2.3 MiB native binary with no Node and no browser DOM.
</p>

<p align="center">
  <a href="https://github.com/v2nt/bleedability/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/v2nt/bleedability/ci.yml?branch=main&style=flat-square&label=ci"></a>
  <a href="https://github.com/v2nt/bleedability/releases"><img alt="Release" src="https://img.shields.io/github/v/release/v2nt/bleedability?style=flat-square&color=c52b30"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/license-MIT-4e5359?style=flat-square"></a>
  <a href="https://github.com/anomalyco/blood"><img alt="Built in Blood" src="https://img.shields.io/badge/blood-0.0.26-c52b30?style=flat-square"></a>
</p>

---

A port of [Mozilla Readability](https://github.com/mozilla/readability) (`main` at [`ab4027a`](https://github.com/mozilla/readability/commit/ab4027a8b37669745016869a37a504727992b2ba), newer than `0.6.0`) to [Blood](https://github.com/anomalyco/blood).

## Install

The install scripts check the download against `SHA256SUMS.txt`.

**Linux and macOS**

```sh
curl -fsSL https://github.com/v2nt/bleedability/releases/latest/download/install.sh | sh
```

**Windows (PowerShell)**

```powershell
irm https://github.com/v2nt/bleedability/releases/latest/download/install.ps1 | iex
```

Or download an archive (`linux-x86_64`, `linux-arm64`, `macos-arm64`, or `windows-x86_64`) from [GitHub Releases](https://github.com/v2nt/bleedability/releases), or build from source with [Blood](https://github.com/anomalyco/blood) `0.0.26` and `clang`:

```sh
blood pkg fetch
blood build bleedability.main -o dist/bleedability   # add .exe on Windows
```

**Linux:** x64 and arm64, glibc 2.34 or newer (Ubuntu 22.04, Debian 12, RHEL 9 or later). Alpine (musl) is not supported.

## Quickstart

```sh
bleedability page.html                                   # Markdown to stdout
curl -sL https://example.com/a | bleedability --url https://example.com/a --format json
bleedability --dir pages --out articles --format html    # whole folder
bleedability --check page.html                           # true or false (exit code 0 or 1)
```

## Two modes

- **Default:** Readability's algorithm plus fixes for problems reported in its issues and pull requests, such as lost headings, footnotes, captions and introductions, better bylines, and declarative shadow DOM.
- **`--compat`:** what Readability itself returns, without those fixes. Use it when results must match Firefox Reader View or an existing Readability pipeline.

Default mode also has rules that come from no upstream report:

- **Titles:** half of a short title is used alone only when a main heading confirms that it names the article and not the site.
- **Bylines:** a signature in the footer of a post is read, and a name after "by" that finishes a sentence stays in the text.
- **Excerpts:** a paragraph made mostly of links is not used as the excerpt.
- **Short posts:** a complete short post is kept as it is, where Readability retries with looser rules and can pull in menus.
- **Sections:** a page made of headed sections, or one without `<main>`, is kept whole when a single section would win.
- **Page furniture:** short blocks named after a page control (toolbar, pagination, signature, advert) and sign-up blocks around an email field are dropped; a block of running text marked only as a "widget" stays.
- **Recipes:** a recipe's name is the title only when the page is named after it.
- **Captions:** a caption repeated across a gallery is shown once.
- **Broken markup:** the article is still found when unclosed font tags wrap a list around the page.

Markdown from default mode leaves out inlined pictures over 1024 bytes, keeping their alt text. It also drops line-number gutters, writes formulas as `$…$` or `$$…$$`, and writes notes as `[^1]` footnotes. Your renderer needs math and footnote support to show the last two.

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
| `--dir <inDir>` | Convert every `.html`, `.htm` and `.xhtml` file below a directory, except the `._` files macOS adds. Links to such files are converted; linked directories are not entered |
| `--char-threshold <n>` | Article length, in UTF-16 units, below which extraction retries with looser rules (default 500, also for 0). It is not a minimum: a shorter article is still returned |
| `--no-images` | Omit images, including SVG, posters and image-only figures. By default, captions that say more than a credit stay |
| `--keep-comments` | Keep the comments below an article. Without it, only pages that are themselves a discussion keep their replies. When comments and article cannot be told apart, you get the article alone. It extracts twice, so it is slower. No effect with `--compat` |
| `--no-links` | Markdown only: write links as their text and images as their alt text |
| `--with-title` | Start Markdown or text with the title, which Readability keeps out of the body. It is always written as plain text on one line |
| `--outline` | Print the metadata and each heading with its character offset in the full Markdown, instead of the article |
| `--max-chars <n>` | Write at most n characters of Markdown or text. It cuts between blocks, or between words when the next block is long, and adds a note when that takes at most half the limit |
| `--metadata-only` | Metadata JSON without the body. It still runs the full extraction, so the fields are the same |
| `--strict` | Exit 1, with nothing on stdout, if the input is clearly Markdown or JSON, there is no readable article, or the output would be empty |
| `--no-clobber` | Fail instead of replacing an existing output file |
| `--manifest <path>` | With `--dir`, write JSON listing `written`, `failed` and `skipped` files |
| `--max-bytes <n>`, `--max-nodes <n>`, `--max-elements <n>` | Refuse larger inputs (default 0, unlimited). `--max-elements` makes the same decision as Readability's `maxElemsToParse`, and stops while parsing unless a later `<frameset>` could still replace the body |
| `--compat` | Reproduce Readability, without the fixes added here |
| `--check` | Print `true` or `false`: does the page look like an article? With `--compat`, a port of `isProbablyReaderable`; by default it also answers false for index pages of teaser cards and link lists. It reads the page as extraction does, declarative shadow roots included. Exit code 1 when false. Not with `--dir` |
| `--check-min-length <n>`, `--check-min-score <x>` | `minContentLength` (default 140) and `minScore` (default 20) for `--check` |
| `--top-candidates <n>` | `nbTopCandidates` (default 5) |
| `--link-density-modifier <x>` | `linkDensityModifier` (default 0) |
| `--keep-classes`, `--keep-class <name>` | `keepClasses`; `classesToPreserve`, repeatable |
| `--video-host <host>` | Also keep embeds from this host, repeatable. Replaces `allowedVideoRegex` |
| `--no-json-ld` | `disableJSONLD` |

Exit codes: 0 success; 1 I/O error, exceeded limit, binary input (PDF, ZIP, gzip, images, MP4, SQLite, programs), a FIFO or device as an output, skipped input (including linked directories and broken links), colliding input, no article with `--strict`, or `false` from `--check`; 2 invalid arguments, including an `--out` that is the input file.

Existing output files are replaced unless you pass `--no-clobber`. `--out` follows symbolic links and refuses read-only files and its own input, including `< file`. With `--dir`, links and junctions below `--out` are refused, though `--out` itself may be one; an existing manifest stops a `--no-clobber` run before any page is written; and names that differ only by case are separate files where the file system allows it.

Input that is clearly Markdown or JSON gives a warning, except with `--compat`; Markdown containing HTML tags is not detected. Warnings go to stderr: unsupported or lossy character sets, and any internal limit that may have changed the result.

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
LENGTH [URL [CHARSET]]\n     length of the page in bytes; use - for none of its own (--url then applies)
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

**Default mode** differs from Readability on purpose. On the 130 test pages its mean token F1 against Readability is 0.9971 and 103 pages have identical text. The largest difference is `wikipedia-3`, where formulas count as text (0.865). Two independent reviews of earlier builds read 172 pages that differed at the time and judged 125 better, 38 neutral, 7 mixed and 2 worse. A third review read 44 pages changed by later work and judged 34 better, 2 neutral, 8 mixed and none worse; the three defects it found are fixed.

**Against text marked by people**, scored the way the Article Extraction Benchmark does it: runs of four words are compared, match rates are averaged over the pages, and one F1 is taken from them. Higher is better:

| Set | Pages | Readability | Default mode | Pages better / worse |
|---|---:|---:|---:|---:|
| Webis web content extraction set | 3,870 | 0.8846 | 0.8912 | 482 / 257 |
| Article Extraction Benchmark | 181 | 0.9425 | 0.9444 | 24 / 14 |

The plain mean of the F1 of each page is lower and shows the same order: 0.8552 against 0.8648 on the first set and 0.9374 against 0.9397 on the second. The second set is one of the seven parts of the first. Pages count as better or worse when their F1 moves by more than 0.001.

These pages were used while tuning, so they are not an unseen test, and the lead is small. On the larger set, a change over 0.1 F1 went our way on 85 pages and against us on 17.

Readability scores higher on two of the seven parts of that set. In `cetd` (0.9097 against 0.9090), nearly all the pages that scored lower when last read one by one (122 of 123, on an earlier build) are ones where default mode removes the "[edit]" links from Wikipedia headings, which the marked text includes. In `cleanportaleval` (0.9251 against 0.9242) four pages score lower and none higher. Most of the big losses elsewhere are short posts whose marked text counts reader comments as content.

On the same 3,870 pages an earlier build of `--compat` gave the same text as Readability on jsdom for 3,859. Of the other 11, 9 match once jsdom's handling of loose table text (see Known gaps) is corrected, and 2 differ by a space.

**On pages kept out of tuning**, 511 pages of seven types from [WCXB](https://github.com/Murrough-Foley/web-content-extraction-benchmark), scored by word F1 averaged over pages:

| Extractor | F1 | Precision | Recall |
|---|---:|---:|---:|
| rs-trafilatura | 0.890 | 0.894 | 0.926 |
| **bleedability** | 0.873 | 0.853 | 0.932 |
| Defuddle | 0.864 | 0.870 | 0.906 |
| dom_smoothie | 0.841 | 0.880 | 0.858 |
| bleedability `--compat` | 0.828 | 0.861 | 0.856 |

rs-trafilatura is ahead overall. Default mode finds the most text (recall) and keeps the most clutter (lowest precision). These totals were looked at for seven builds, which makes them weaker evidence than a single look; no rule was chosen from them. Scores by page type are in [tests/accuracy](tests/accuracy/README.md).

Not ported from Readability's API: `serializer`, `visibilityChecker` and `debug`, which take JavaScript functions or browser logging, regular expressions for video hosts, and working on an existing DOM.

## Benchmarks

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/bench-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/bench-light.svg">
    <img alt="Benchmark medians comparing bleedability against Node + jsdom across cold start, batch time, and peak memory" src="docs/assets/bench-light.svg" width="760">
  </picture>
</p>

Medians on an Intel Core i7-11800H, 32 GiB RAM, Windows 11, Node 26.15.1. Both sides emit plain text only. Spread and first-run times are in [results.md](tests/bench/results.md).

| Run | bleedability | Readability + jsdom | Ratio |
|---|---:|---:|---:|
| 244 KB page, new process | 17.1 ms | 735 ms | 43x |
| 15 KB article, new process | 6.5 ms | 518 ms | 79x |
| 756 B article, new process | 6.1 ms | 499 ms | 81x |
| 15 KB article, both already running | 0.37 ms | 6.4 ms | 17x |
| 756 B article, both already running | 0.07 ms | 2.3 ms | about 33x |
| 130 pages, one process | 0.26 s | 9.6 s | 36x |
| Peak memory, 244 KB page | 7.4 MiB | 152 MiB | 20x |
| Peak memory, 130 pages | 27 MiB | 1,267 MiB | 48x |

Most of the single-page gap is Node starting up. The "already running" rows leave that out: Readability in a warm Node process against one open [`--stream`](#many-pages) process, called from Node through a pipe with the small client in [stream.mjs](tests/bench/stream.mjs). Starting a new process for each small article is slower than a warm Node. The 130-page rows use `--dir`, which converts up to four pages at once; with `BLOOD_THREADS=1` that batch took 0.57 s and 20 MiB.

The first batch run over 130 newly written files took 10.1 s, no faster than Readability (9.6 s). On this PC, bleedability and dom_smoothie are slow to open each new file the first time, but Node is not. The likely cause is antivirus scanning, which we have not confirmed. Later runs over the same files take the time in the table. The Windows binary is 2.3 MiB, of which the character set and host name tables are about 0.4 MiB. The runs use default mode.

Against other fast extractors: writing the 130 test pages as HTML takes 370 ms in default mode, 255 ms with `--compat` and 427 ms with the Rust library dom_smoothie. On 1,497 larger mixed pages bleedability takes 7.1 s and dom_smoothie 7.6 s, but dom_smoothie is a little faster on documentation, listing and product pages. See [compare.md](tests/bench/compare.md).

Reproduce with `tests/bench/bench.ps1` (Windows) or `tests/bench/bench.sh` (macOS, Linux).

<details>
<summary>Try it on your own pages with a coding agent</summary>

Paste this into your agent to see whether switching is worth it for your workload:

```text
Grab the latest bleedability release for this OS (verify SHA256SUMS.txt) or build it from source in a temp dir.
Run it on 5–10 HTML pages from my project (or save a few URLs I read) alongside my current extractor.
Compare cold start, batch/warm time, peak memory, and diff the extracted text and metadata.
Tell me plainly whether it's faster and cleaner for my pages—including any case where it's worse.
```

</details>

## Untrusted input

Scripts, event handlers, and `javascript:` and similar URLs in links and sources are removed from HTML output (a `srcset` holding one is removed whole; an image's `data-src`, which cannot run it, is kept as it is), and Markdown output escapes text that would become markup. This is not a complete sanitiser. When you show pages from strangers, pass the HTML, or the HTML rendered from Markdown, through a dedicated sanitiser, and add a Content-Security-Policy as a second layer.

Embedded videos, iframes and remote images can remain and will contact their hosts when displayed. `--no-images` does not prevent that for other embeds, so it is not a privacy control. For services, set `--max-bytes`, `--max-nodes` and a process timeout.

## Known gaps

- **Articles in pieces:** default mode joins the parts of an article built from unlike blocks when they hold most of the page's prose, and keeps pages made of headed sections whole. Some sections on service pages, some page-builder blocks and some forum threads may still be lost. So may some results made of link cards, and a page with only a few words of main text can give its header instead. On list pages and shop pages, the rule that keeps rows of entries can choose the entries over prose elsewhere on the page: in a scan of 9,986 public pages, 18 lost 500 or more characters of prose compared with the build before that rule. For 74 upstream issues the reported page is gone or was never named, so they could not be checked; see [docs/upstream-status.md](docs/upstream-status.md). Gists and Medium embeds become links, because their content is not in the page.
- **Names:** an article whose block has a name used for page furniture, such as `banner`, can be lost when a list of related cards stands beside it.
- **Discussions:** GitHub issues can miss some linked events and commit references, and very short opening posts.
- **Clutter:** default mode keeps some text Readability drops. Front pages may still start with a few section links. Known cases are card adverts, promotional FAQs, and related products or posts under a page with little text of its own. A sidebar next to the article can be joined to it when its class name looks like content, such as `content-3`.
- **HTML parsing:** elements nested over 512 deep are flattened, and formatting elements over 24 deep are not reopened. `<template>` content is dropped, except declarative shadow roots in default mode. Text misplaced inside a table goes before it, as the HTML standard says, while jsdom puts it after. Comments after `</body>` may land in a different place. Markup inside `<noframes>` is written escaped, while Readability writes it raw.
- **Hostile nesting:** clean-up stops testing candidates after 2 million node visits, so extremely nested pages may keep blocks Readability would remove; a warning says so. No test page comes near it. The slowest hostile test in the suite takes 5 to 11 seconds; 10 MiB of empty `<p>` took about 34 seconds, and 15 with `--compat`.
- **Memory:** input is read whole, not streamed. Peak memory for one page of plain paragraphs, with Markdown output on Windows, was about 13 MiB for 1 MiB, 43 MiB for 5 MiB and 153 MiB for 20 MiB, in both modes. Pages made almost entirely of tiny unclosed elements need far more: 10 MiB of `<p>x` peaked at about 770 MiB and 10 MiB of empty `<p>` at about 560 MiB (about 1,030 MiB on macOS). Use `--max-nodes` for untrusted input; with `--max-nodes 100000` the `<p>x` page is refused with an error, at a peak of about 26 MiB.
- **Character sets:** every encoding of the WHATWG standard is decoded. Without `--charset`, input that is valid UTF-8 is read as UTF-8 whatever the page declares, and a `<meta>` further than 1 MB into the page is not looked for.
- **Hidden pages:** a main column that stays hidden until a script runs is treated as hidden, so its text can be missing.
- **URLs:** a page `<base>` over 2,048 bytes is ignored when repeating it in the article's links would add more than 8 MiB.
- **Output differences:** comments are dropped, a leading byte order mark is removed, `<` and `>` are escaped in attributes, and a newline that starts a `<pre>` is preserved with an extra one, as HTML requires. `--compat` also keeps the text of `<noframes>` and `<xmp>` escaped, where Readability writes it as markup, and replaces `<plaintext>` with its contents. An element whose name contains `<` loses its tag and keeps its contents.
- **Markdown and text:** a list that counts down keeps its numbers as text in bullets, and an item that holds only a list still starts with `- - ` when other items stand beside it. Text cut by `--max-chars` can keep a `[1]` whose note is gone. table rows with block content, such as several lines of code in a cell, become a list. A merged cell's text is written once, in its first column and row, with empty cells for the rest. Several header rows are joined column by column (`2020 May`), and a header over some of the columns is repeated in each. A table without header cells has its first row as the header. Tables over 64 columns become plain blocks, list indentation stops at 12 levels, and SVG keeps only its text. Reading time for Thai, Lao, Khmer and Burmese rests on an estimated 800 characters a minute.
- **Math and notes:** MathML without TeX is converted for common elements only; the rest stays plain text. Formulas now count as text, so the test page `wikipedia-3`, whose reference has them as images, scores 0.865. Sidenotes set in the margin, as in Tufte CSS, still run into the sentence.
- **Batch mode:** `--dir` lists folders with the standard library, not Blood's `walk` package, which needs foreign-function access. Inputs that would share an output name, and folders nested too deeply, are reported and give exit code 1. When the file system treats two output names as one (`straße` and `STRASSE` on macOS), the first is kept and the later input is reported.
- **Files:** `--no-clobber` never replaces a file and never shows a partial one. On file systems with neither hard links nor exclusive rename, a crash can leave a partial file. On volumes where a folder cannot be held open by handle or number (exFAT and FAT32 on macOS, Linux without `/proc`), a folder swapped for a link during a run can receive a temporary file with page text; finished pages are checked before they are put in place.
- **Not tested:** the CI workflow. There is no Intel Mac build. Linux was tested with Ubuntu 22.04 only: x86_64 under WSL2, arm64 in a virtual machine on a Mac.

## Tests

```sh
npm ci --prefix tests/oracle && npm ci --prefix tests/markdown
bash scripts/gate.sh dist/bleedability full   # add .exe on Windows (Git Bash)
```

[gate.sh](scripts/gate.sh) runs the unit, fuzz, parity, mutation, command line, character set, hostile input and Markdown suites, and lists each command with its thresholds. `quick` in place of `full` leaves out the fuzz, mutation and Markdown suites.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the project rules and checks, and [DESIGN.md](DESIGN.md) for logo and asset rules.

## License

MIT, see [LICENSE](LICENSE). Mozilla Readability is Apache-2.0; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
