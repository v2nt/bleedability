# Command-line guide

[Home](../README.md) · [Options](#options) · [Many pages](#many-pages) · [Limits](limits.md) · [JavaScript API](../npm/README.md)

bleedability reads a file or standard input. It does not fetch URLs or execute scripts. Pass the original URL to resolve links and images.

```sh
bleedability page.html
bleedability --format json --url https://example.org/news/ page.html
bleedability --dir pages --out articles --format html --no-clobber
bleedability --check page.html
```

## Two modes

- **Default:** Readability's algorithm plus fixes for problems reported in its issues and pull requests, such as lost headings, footnotes, captions and introductions, better bylines, and declarative shadow DOM.
- **`--compat`:** targets [Mozilla Readability at ab4027a](https://github.com/mozilla/readability/commit/ab4027a8b37669745016869a37a504727992b2ba) without those fixes. See [measured parity](benchmarks.md#parity-with-readability) for exceptions.

Additional default-mode behavior includes the following.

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

[docs/upstream-status.md](upstream-status.md) lists every upstream issue and every open or unmerged pull request, with what was done about it.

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
| `--outline` | Print the metadata and each heading with its character offset in the full Markdown, instead of the article. Markdown only |
| `--max-chars <n>` | Write at most n characters of Markdown or text. It cuts between blocks, or between words when the next block is long, and adds a note when that takes at most half the limit |
| `--metadata-only` | Metadata JSON without the body. It still runs the full extraction, so the fields are the same |
| `--strict` | Exit 1, with nothing on stdout, if the input is clearly Markdown or JSON, there is no readable article, or the output would be empty |
| `--no-clobber` | Fail instead of replacing an existing output file |
| `--manifest <path>` | With `--dir`, write JSON listing `written`, `failed` and `skipped` files |
| `--max-bytes <n>`, `--max-nodes <n>`, `--max-elements <n>` | Refuse larger inputs (default 0, unlimited). `--max-elements` makes the same decision as Readability's `maxElemsToParse`, and stops while parsing unless a later `<frameset>` could still replace the body |
| `--compat` | Reproduce Readability, without the fixes added here |
| `--help`, `--version` | Print the options or the version and exit |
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

The other options apply to every page. A page that fails gets an `error` answer and the stream goes on. A request line it cannot read ends the process with exit code 1. Close stdin to finish. Read answers while you write: if both sides only write, the pipes fill up and both wait. [stream.mjs](../tests/bench/stream.mjs) is a 50-line Node client.

The CLI omits the following parts of Readability’s API — `serializer`, `visibilityChecker` and `debug`, which take JavaScript functions or browser logging, regular expressions for video hosts, and working on an existing DOM.
