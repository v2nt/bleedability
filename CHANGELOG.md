# Changelog

Notable changes to bleedability. Versions follow semantic versioning; while pre-1.0, minor versions may change CLI flags or JSON fields.

## [0.1.0] - 2026-12-27

Initial public release.

### Highlights
- Port of [Mozilla Readability](https://github.com/mozilla/readability) (`main` at `ab4027a`, newer than `0.6.0`) to Blood `0.0.25`.
- Single native binary (1.16 MiB on Windows x64) with zero Node and zero browser DOM dependencies.
- Pure core library (`caps: []`) with file, stdio, and clock effects isolated in `src/cmd.blood`.

### Two extraction modes
- **Default:** Readability's algorithm plus 122 targeted fixes for upstream issues and pull requests (gated behind `!d.tune.compat`), including recovered headings, captions, introductions, footnotes, declarative shadow DOM, better bylines, lazy media, and stricter `--check` for teaser-card index pages.
- **`--compat`:** reproduces Readability `ab4027a` without those additions.

### CLI
- Outputs `md` (default), `html`, `text`, and `json`, plus `--metadata-only` and `--check`.
- Batch conversion with `--dir`, `--out`, `--manifest`, and `--no-clobber`.
- Safety and tuning flags: `--strict`, `--max-bytes`, `--max-nodes`, `--max-elements`, `--url`, `--char-threshold`, `--no-images`, `--top-candidates`, `--link-density-modifier`, `--keep-classes`, `--keep-class`, `--video-host`, `--no-json-ld`.
- Rejects binary input (PDF, ZIP, gzip, images), FIFO/device outputs, input-equals-output aliases, and colliding batch output names.
- Decodes UTF-8, UTF-16, Windows-1252, ISO-8859-15, and Windows-1251, warning on stderr for unsupported or lossy charsets.

### Verification
- `--compat`: 130/130 exact text and simplified HTML structure parity, 1.000 mean/median token F1, 100% title/byline/siteName match (`tests/oracle/report.json`).
- Mutation differential: 773/780 (99.1%) exact text and metadata match across two seeds and three rounds, 0 crashes (`tests/oracle/mutation-report.json`).
- 306/306 live pages from upstream issues matched on exact text in `--compat`.
- All 757 upstream issues and open/closed PRs triaged in [`docs/upstream-status.md`](docs/upstream-status.md) (122 implemented, 2 not fixed).
- Hostile input suite (`tests/hostile/hostile.mjs`), Markdown round-trip suite (`tests/markdown/roundtrip.mjs`), CLI end-to-end suite (`tests/cli/cli.mjs`), and extraction fuzz tests.
- Cross-platform CI and release workflows configured for `linux-x86_64`, `macos-arm64`, and `windows-x86_64`.

### License
- MIT; Mozilla Readability is Apache-2.0 (`THIRD-PARTY-NOTICES.md`).
