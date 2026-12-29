# Changelog

Notable changes to bleedability. Versions follow semantic versioning; while pre-1.0, minor versions may change CLI flags or JSON fields.

## [0.1.0] - Unreleased

Initial public release.

### Highlights
- Port of [Mozilla Readability](https://github.com/mozilla/readability) (`main` at `ab4027a`, newer than `0.6.0`) to Blood `0.0.25`.
- Single native binary (2.2 MiB on Windows x64) with zero Node and zero browser DOM dependencies.
- The Linux programs (x64 and arm64) need glibc 2.34 or newer: Ubuntu 22.04, Debian 12, RHEL 9 or later. Alpine (musl) is not supported.
- Pure core library (`caps: []`) with file, stdio, and clock effects isolated in `src/cmd.blood`.

### Two extraction modes
- **Default:** Readability's algorithm plus fixes for 124 upstream issues and pull requests, including recovered headings, captions, introductions, footnotes, declarative shadow DOM, better bylines, lazy media, and stricter `--check` for teaser-card index pages.
- **`--compat`:** reproduces Readability `ab4027a` without those additions.
- Default mode keeps linked entries on listing and collection pages, also below a long introduction or a featured post, keeps related cards out of short posts, and preserves word boundaries around removed inline controls.

### CLI
- Outputs `md` (default), `html`, `text`, and `json`, plus `--metadata-only`, `--outline` and `--check`.
- Markdown with tables, footnotes, formulas and fenced code; `--with-title`, `--no-links` and `--max-chars` shape it for other programs.
- Default Markdown keeps the address of a link around a code listing, also inside a table cell. Short `--max-chars` output skips a leading thematic break when it would crowd out the text.
- `--keep-comments` keeps the comments below an article.
- `--stream` answers many pages in one process.
- Batch conversion with `--dir`, `--out`, `--manifest`, and `--no-clobber`. It converts up to four pages at once; `BLOOD_THREADS=1` turns that off and saves memory.
- Safety and tuning flags: `--strict`, `--max-bytes`, `--max-nodes`, `--max-elements`, `--url`, `--char-threshold`, `--no-images`, `--top-candidates`, `--link-density-modifier`, `--keep-classes`, `--keep-class`, `--video-host`, `--no-json-ld`.
- `--dir` refuses links and junctions below `--out`, and writes each page through a temporary file. On Windows it also removes those files when an output folder is swapped for a link while they are made.
- Rejects binary input (PDF, ZIP, gzip, images), FIFO/device outputs, input-equals-output aliases, and colliding batch output names.
- Decodes every encoding of the WHATWG standard, with `--charset` for the HTTP header, and warns on stderr about unsupported or lossy ones.

### Verification
- `--compat`: 130/130 exact text and simplified HTML structure parity, 1.000 mean/median token F1, 100% title/byline/siteName match (`tests/oracle/report.json`).
- Mutation differential: 773/780 (99.1%) exact text and metadata match across two seeds and three rounds, 0 crashes (`tests/oracle/mutation-report.json`).
- 306/306 live pages from upstream issues matched on exact text in `--compat` (measured on an earlier build).
- All 757 upstream issues and open/closed PRs triaged in [`docs/upstream-status.md`](docs/upstream-status.md) (124 implemented, 65 declined with a reason, 74 not checkable because the page is gone or was never named).
- Hostile input suite (`tests/hostile/hostile.mjs`), Markdown round-trip suite (`tests/markdown/roundtrip.mjs`), CLI end-to-end suite (`tests/cli/cli.mjs`), and extraction fuzz tests.
- 99,923 public web pages read without a crash or a hang on an earlier build, and 9,986 on a build one fix before the final code (`tests/scale`).
- Word F1 of 0.873 on 511 held-out pages of seven types, against 0.828 for `--compat` (`tests/accuracy`).
- The full test gate passes on Windows x86_64, Linux x86_64, Linux arm64 (in a virtual machine) and macOS arm64. The CI workflow has not been run yet.

### License
- MIT; Mozilla Readability is Apache-2.0 (`THIRD-PARTY-NOTICES.md`).
