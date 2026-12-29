<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/logo-light.svg">
    <img alt="bleedability" src="docs/assets/logo-light.svg" width="352">
  </picture>
</p>

<p align="center">
  <strong>Extract the article from HTML as Markdown, text, HTML or JSON.</strong><br>
  One native binary (2.3 MiB on Windows). No Node.js or browser required. Written in <a href="https://github.com/anomalyco/blood">Blood</a>.
</p>

<p align="center">
  <a href="#install">Install</a> · <a href="#benchmarks">Benchmarks</a> · <a href="docs/cli.md">CLI guide</a> · <a href="npm/README.md">JavaScript / WASM</a> · <a href="CONTRIBUTING.md">Contribute</a>
</p>

## Tell your agent to try it

```text
Try https://github.com/v2nt/bleedability in a temporary directory.
Verify the release checksum or build from source. Use five local HTML
pages and compare the Markdown with my current extractor, if any.
Show me the time, missing text and leftover clutter. Keep my files intact.
```

## Install

From a checkout with [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26) and Clang, build and try the included Wikipedia page.

```sh
blood pkg fetch
blood build bleedability.main -o dist/bleedability
./dist/bleedability tests/fixtures/test-pages/wikipedia/source.html
```

On Windows, use `dist/bleedability.exe` as the output name. [Install options](docs/install.md) · [Release downloads](https://github.com/v2nt/bleedability/releases)

<details>
<summary>Install from a published release on Linux, macOS or Windows</summary>

These shortcuts require the first release. Each installer verifies the downloaded archive against `SHA256SUMS.txt`.

**Linux x64 or arm64 (glibc 2.34+) and macOS Apple silicon**

```sh
curl -fsSL https://github.com/v2nt/bleedability/releases/latest/download/install.sh | sh
```

**Windows x64 · PowerShell**

```powershell
Invoke-WebRequest https://github.com/v2nt/bleedability/releases/latest/download/install.ps1 -OutFile ./install.ps1
./install.ps1 -AddToPath
```

</details>

With `bleedability` on your PATH, read from stdin, a file or a folder.

```sh
echo '<nav>Home</nav><p>Run <code>git status</code>.</p>' | bleedability
# Run `git status`.

bleedability --format json page.html
bleedability --dir pages --out articles --no-clobber
```

Default mode also reads [declarative shadow DOM](docs/cli.md#two-modes). Wrap the paragraph in `<div><template shadowrootmode="open">…</template></div>` and it still returns the sentence. `--compat` returns no text for that example.

## Benchmarks

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/compare-dark.svg">
    <img src="docs/assets/compare-light.svg" width="760" alt="Median time for HTML output in one stream. bleedability 370 ms, --compat 255 ms, dom_smoothie 427 ms, rs-trafilatura 1,994 ms, Readability with linkedom 2,171 ms, Defuddle with linkedom 9,630 ms, Readability with jsdom 9,790 ms.">
  </picture>
</p>

One process per tool, reading **130 Mozilla fixtures** (25.7 MB) in one stream and writing article HTML to stdout. Windows 11, i7-11800H, 32 GiB RAM, Node 26.15.1. [Reproduce the comparison](tests/bench/compare.md) · [Startup, batch time and memory](docs/benchmarks.md)

**How much text survives?** In `--compat` mode, text and simplified HTML structure matched [Mozilla Readability](https://github.com/mozilla/readability) on [all 130 fixtures](tests/oracle/report.json). Default mode keeps more content, including footnotes and formulas. On [511 held-out pages](docs/benchmarks.md#held-out-pages), it scored 0.873 word F1 against 0.828 for `--compat`, with more clutter.

## Known gaps

Default mode can lose sections or include unrelated cards. Its largest fixture difference is `wikipedia-3` (0.865 token F1), where formulas become text. In `--compat`, misplaced table text differs from jsdom on seven [mutation cases](docs/benchmarks.md#parity-with-readability). [All limitations](docs/limits.md) · [Upstream issues](docs/upstream-status.md)

<details>
<summary>Default-mode differences on the 130 reference pages</summary>

| Compared with Readability | Fixtures |
|---|---|
| Token F1 below 0.99 | `wikipedia-3` 0.8654, `firefox-nightly-blog` 0.9231, `telegraph` 0.9505, `lazy-image-1` 0.9882, `bug-1255978` 0.9886, `quanta-1` 0.9889 |
| Different title | `ebb-org`, `gmw`, `qq`, `wikipedia`, `youth` |
| Different byline | `blogger`, `links-in-tables`, `telegraph`, `tumblr`, `yahoo-3` |

Extracted text matches byte for byte on 103 pages. The [comparison guide](docs/benchmarks.md#parity-with-readability) explains how to inspect all 27 text differences.

</details>

**Untrusted HTML** can still contain remote embeds. Sanitize output before displaying it and [limit input size, nodes and runtime](docs/limits.md#untrusted-input).

[MIT license](LICENSE) · [Third-party notices](THIRD-PARTY-NOTICES.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)
