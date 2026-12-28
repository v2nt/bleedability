# bleedability — Orchestrator-Ready Execution Plan

Fast, zero-Node, zero-JSDOM **Readability** HTML-to-article extractor written in **Blood `v0.0.25`**. Single native CLI binary, reusable Blood library (`caps: []`), and future compact `.wasm` build.

> **Name:** `bleedability` (cleaner across CLI, Blood package, and WASM than `bleedability-cli`).

---

## 0. Pre-Installed Environment (Ready on Turn 1)

| Component | Location / Version | Notes |
| :--- | :--- | :--- |
| **T3 Project** | `bleedability` (`D:\emdash\repositories\bleedability`) | git `main` initialized, scripts configured |
| **Blood CLI** | `blood 0.0.25 (#02fef4fd)` (`%LOCALAPPDATA%\Programs\Blood\bin\blood.exe`) | On user `PATH`, SHA-256 verified |
| **MSVC + Win SDK** | MSVC `14.44.35207` · Windows SDK `10.0.26100.0` | Installed |
| **LLVM + hyperfine** | LLVM `23.1.7` (`C:\Program Files\LLVM\bin`, `LLVM-C.dll` present) · `hyperfine 2.0.0` (on user `PATH`) | Verified end-to-end: `blood new` → `blood test` → `blood build` → native `.exe` ran (`hello from smoke`) |
| **Oracle harness** | [tests/oracle/oracle.mjs](tests/oracle/oracle.mjs) + [tests/oracle/compare.mjs](tests/oracle/compare.mjs) | `@mozilla/readability` + `jsdom` installed |
| **Golden corpus** | `tests/fixtures/test-pages/` (**130 real Mozilla Readability test pages**) | Pre-fetched; snapshots in `tests/oracle/snapshots/*.json` |
| **Blood skill doc** | `%LOCALAPPDATA%\Programs\Blood\share\blood\skill\SKILL.md` | Authoritative `v0.0.25` syntax & stdlib cheat sheet |

---

## 1. Exact v0.1.0 Contract

### CLI interface
```text
bleedability [OPTIONS] [FILE]
```
- **Inputs:** positional `FILE`, stdin (when no `FILE` and no `--dir`), or `--dir <inDir>` (batch convert with `pkg/walk`).
- **Flags:**
  - `--url <base>` — base URL for resolving relative `href`/`src` links
  - `--format md|html|text|json` — default: `md` (`markdown` alias accepted)
  - `--out <path>` — write output to file (or output directory with `--dir`)
  - `--char-threshold <n>` — default `500`
  - `--no-images` — omit images from output
  - `--metadata-only` — output metadata JSON without body
  - `--strict` — exit `1` if no readable article is found
  - `--version`, `--help`
- **Exit codes:** `0` success · `1` I/O error or no article with `--strict` · `2` invalid CLI args.
- **JSON output schema (`--format json`, matches `tests/oracle/compare.mjs`):**
  ```json
  {
    "ok": true,
    "title": "...",
    "byline": "...",
    "siteName": "...",
    "publishedTime": "...",
    "excerpt": "...",
    "lang": "en",
    "dir": "ltr",
    "length": 1234,
    "readingTimeMin": 5,
    "textContent": "...",
    "content": "<article>...</article>",
    "markdown": "# ..."
  }
  ```

### Explicit non-goals for v0.1.0
- No HTTP client / JS runtime / headless browser (compose with `curl`, Playwright, MCP; avoids Blood's unaudited pre-alpha TLS).
- No full CSS stylesheet cascade (inline `style` + class/id/attribute heuristics only).
- No full HTML5 foster-parenting / adoption-agency tree repair (tolerate common broken HTML safely; never panic, hang, or overflow stack).
- Target **high word-token F1 & metadata parity** against `@mozilla/readability`, NOT byte-identical JSDOM HTML markup.

---

## 2. Exact Blood `v0.0.25` Manifest & Dependencies

```blood
Package {
    name: "bleedability"
    version: "0.1.0"
    entry: "bleedability.main"
    deps: [
        Dep { name: "html", source: .Blood }
        Dep { name: "walk", source: .Blood, caps: [.Fs, .Env] }
    ]
}
```
- Verify exact `Dep` caps after `blood pkg add html` and `blood pkg add walk` + `blood pkg lock` (note: keep core library modules **pure `caps: []`**; only `src/main.blood` uses `std.sys.Fs`, `std.sys.Stdio`, `std.os.args()`, and `walk`).
- **Reuse `pkg/html`:** `html.decode_entities_in`, `html.is_safe_url`, `html.escape_text`, `html.escape_attr`, `html.escape_url`. **Never** hand-roll entity decoding!
- **Pitfalls to enforce across every worker:**
  - `std.SecureMap` (not unseeded `Map`/`Set`) for any map keyed by untrusted HTML strings.
  - Flat arena DOM (`Vec<Node>`, `NodeId = u32`, `NONE: u32 = std.u32.MAX`). **Iterative explicit-stack traversal only** — zero unbounded recursion.
  - `//`/`///` comments only (no `/* */`), `let x: u64 = 0` (no `let mut`), `s.len()` (method), one statement per line, no trailing `;`.
  - Use `blood test` in the inner loop; reserve `blood check` + `blood lint --dead` + `blood build` for phase gates.

---

## 3. File Map & Frozen Module Interfaces

Freeze `package.blood` and `src/types.blood` in Wave 0 so Waves 1–3 never edit the same file.

```text
src/
  types.blood          # Arena DOM (Node, Attr, Doc), Article, Options, Error, NONE_NODE
  tokenizer.blood      # tokenize(src: str) -> Vec<Token> (raw-text, void, comments, attrs, entities via pkg/html)
  dom.blood            # parse_dom(src: str) -> Doc + iterative helpers (text_of, link_density, remove, unwrap, kids)
  heuristics.blood     # ASCII case-insensitive matchers: unlikely, ok_maybe, positive, negative, byline, share, ad
  metadata.blood       # extract_metadata(doc: Doc) -> Metadata (OG, Twitter, JSON-LD, <title> trim, byline, date, lang, dir)
  clean.blood          # pre_clean, post_clean, lazy_images, resolve_urls(base_url), strip_unsafe_urls
  score.blood          # score_candidates, select_top_node, merge_siblings, retry_flags (stripUnlikely -> weightClasses -> cleanConditionally)
  serialize_html.blood # serialize_html(doc: Doc, root: NodeId) -> str (clean sanitized HTML via pkg/html)
  serialize_md.blood   # serialize_md(doc: Doc, root: NodeId, opts: Options) -> str (headings, lists, tables, pre/code, links, imgs)
  serialize_text.blood # serialize_text(doc: Doc, root: NodeId) -> str (clean paragraphs/newlines for token F1 & reading)
  extract.blood        # pub fn extract(src: str, opts: Options) -> Article fails { Error }
  main.blood           # Thin CLI: parse args, stdin/file/--dir, format dispatch, exit codes
tests/
  oracle/              # READY: oracle.mjs, compare.mjs, snapshots/*.json (130 pages)
  fixtures/test-pages/ # READY: 130 Mozilla Readability HTML fixtures
  bench/               # Orchestrator adds hyperfine + peak RSS script
.github/workflows/
  ci.yml               # Linux x64, macOS arm64, Windows x64: check, lint, test, compare.mjs
  release.yml          # Tagged v* builds + SHA256SUMS.txt
```

### Core `Article` & `Options` shape (for `src/types.blood`)
- `Options`: `url: str`, `char_threshold: u64 = 500`, `keep_images: bool = true`, `metadata_only: bool = false`, `strip_unlikely: bool = true`, `weight_classes: bool = true`, `clean_conditionally: bool = true`
- `Article`: `ok: bool`, `title: str`, `byline: str`, `site_name: str`, `published_time: str`, `excerpt: str`, `lang: str`, `dir: str`, `length: u64`, `reading_time_min: u64`, `text_content: str`, `content: str`, `markdown: str`
- Retry loop in `extract.blood`: match Mozilla Readability's exact 3-step fallback when extracted `text_content.len() < char_threshold`:
  1. disable `strip_unlikely`
  2. disable `weight_classes`
  3. disable `clean_conditionally`
  4. keep whichever attempt produced the longest clean text (or mark `ok: false` if empty).

---

## 4. Parallel Execution Waves (Single Orchestrator DAG)

Execute in **4 tight waves**. Never let two workers edit the same file.

### Wave 0 — Scaffold & Freeze (Orchestrator, ~5–10 min)
1. Verify `blood --version`, `clang --version`, `lld-link --version`, `hyperfine --version`.
2. Initialize `package.blood` (`blood pkg add html`, `blood pkg add walk`, `blood pkg lock`), write `src/types.blood` + empty compile-clean stubs for all modules, run `blood check`.
3. **Gate:** `blood check` exits `0`.

### Wave 1 — Parallel Build (5 concurrent workers, single-file ownership)
- **Worker A (`tokenizer.blood`, `dom.blood` + `dom_tests.blood`):** Byte-slice HTML5-tolerant tokenizer, void tags, raw-text tags (`script`, `style`, `textarea`, `title`, `xmp`, `iframe`, `noembed`), comments/doctypes, `pkg/html` entity decoding in text & attrs, flat arena DOM, iterative helpers (`children`, `inner_text`, `link_density`, `remove_node`, `unwrap_node`, `tag_lower`, `attr_get`, `class_id_buf`).
- **Worker B (`heuristics.blood`, `clean.blood`, `score.blood` + `score_tests.blood`):** Port Mozilla Readability's exact scoring constants, class/id matchers (ASCII-folded, regex-free for speed!), `pre_clean` (strip scripts/styles/hidden/aria-hidden), `score_candidates`, `select_top_node`, `merge_siblings`, `post_clean` (forms, empty blocks, share/ad/comment removal, duplicate `h1`/`h2`, lazy `data-src`/`srcset` promotion, relative URL resolution, `javascript:` stripping via `html.is_safe_url`).
- **Worker C (`metadata.blood` + `metadata_tests.blood`):** `<meta>` OpenGraph/Twitter/Dublin Core/article tags, lightweight JSON-LD `"headline"`/`"author"`/`"datePublished"` scan, `<title>` site-suffix separator trimming (` - `, ` | `, ` — `, ` :: `), `rel="author"` / byline heuristics, `lang`/`dir`, `excerpt` fallback to first `<p>`.
- **Worker D (`serialize_html.blood`, `serialize_md.blood`, `serialize_text.blood` + `serialize_tests.blood`):** Iterative serializers. Markdown serializer handles headings (`#..######`), paragraphs, bold/italic/code, fenced `<pre><code>` with language from `class="language-..."`, nested `ul`/`ol`, blockquotes, GFM tables, links, images (honoring `--no-images`), `<hr>`, `<br>`.
- **Worker E (`extract.blood`, `main.blood`, `cli_tests.blood`):** Retry-flag extraction pipeline, JSON/MD/HTML/text formatting (`@derive(std.Json)` or clean `std.json` writer matching exact oracle schema keys!), CLI flag parser, stdin/file/`--dir`, `provide { std.sys.MemFs }` CLI tests.

**Wave 1 Gate:** Orchestrator runs `blood test` + `blood check` + `blood build bleedability.main -o dist/bleedability.exe`. All green.

### Wave 2 — Differential Tuning Loop (Orchestrator + targeted fix workers, ~1–2 hrs)
1. Run the 130-page golden oracle:
   ```powershell
   node tests/oracle/compare.mjs --bin dist/bleedability.exe --fixtures tests/fixtures/test-pages --oracle tests/oracle/snapshots --out tests/oracle/report.json
   ```
2. Sort `worst10` from `report.json`, group root causes (DOM quirks vs scoring weights vs `clean_conditionally` vs metadata vs hidden-node heuristics), dispatch 1 targeted fix per module owner, rebuild, re-run `compare.mjs`.
3. **Target bar (do NOT stop until met or explicitly blocked):**
   - `crashed == 0` on all 130 pages
   - **`meanF1 >= 0.90`**, **`medianF1 >= 0.95`**
   - **`title >= 85%`** (push toward 90%+)
   - Every remaining low-F1 page explained honestly (e.g., fixture requires CSS cascade or JS quirk)

### Wave 3 — Hardening, Benchmarks & Release Polish (3 parallel workers)
- **Worker F (Adversarial fuzz & safety):** Add tests for 50,000-deep nested `<div>`, unclosed `<script>`/`<style>`, 10 MB synthetic HTML, malformed entities (`&#9999999999;`), NUL/invalid UTF-8, HashDoS colliding attributes, XSS (`javascript:` links, `onerror=`). Run `blood test --fuzz 30s` and `blood lint --dead`.
- **Worker G (Benchmarks):** Write `tests/bench/bench.ps1` (and `.sh`) running `hyperfine` comparing `dist/bleedability.exe` vs `node tests/oracle/oracle.mjs` (Node + `@mozilla/readability` + JSDOM):
  1. Single-page cold start (representative AI-agent/CLI call)
  2. Batch 130-page corpus run (`--dir`)
  3. Peak RSS memory + binary size
- **Worker H (Release kit & docs):** Write `README.md` (10s quickstart, CLI flags, **real committed parity table from `report.json`**, **real `hyperfine` benchmark table**, **explicit Known gaps**), `LICENSE` (MIT), `THIRD-PARTY-NOTICES.md` (Mozilla Readability Apache-2.0), `.github/workflows/ci.yml`, `.github/workflows/release.yml`.

**Final Release Gate (all must pass after final edit):**
1. `blood check` → exit `0`
2. `blood lint --dead` → exit `0` (0 dead warnings or justified)
3. `blood test` → all passing (including fuzz/hostile tests)
4. `blood build bleedability.main -o dist/bleedability.exe` (test `--opt`/`--lto` only if output matches oracle identically!)
5. `node tests/oracle/compare.mjs --bin dist/bleedability.exe --fixtures tests/fixtures/test-pages --oracle tests/oracle/snapshots --min-f1 0.90 --out tests/oracle/report.json` → exit `0`, `crashed=0`
6. Benchmarks recorded with exact hardware, versions, and reproducible commands.

---

## 5. Fast-Follow (`v0.2.0`, after `v0.1.0` ships)
- Compact `.wasm` target + tiny npm wrapper (Cloudflare Workers / Bun / browser)
- `blood pkg` entry + PR to `blood.so` and `Angroys/mac-on-blood`
- Optional MCP server wrapper using `pkg/mcp`

---

## 6. Copy-Paste Kickoff Prompt for the Orchestrator

> Read `AGENTS.md` and `PLAN.md` in `D:\emdash\repositories\bleedability`. Execute Waves 0 → 3 end-to-end with parallel subagents owning single files. Do not stop until the Final Release Gate passes (including `crashed=0` and `meanF1>=0.90` on all 130 Mozilla Readability fixtures), real `hyperfine` benchmarks are measured, and `README.md` + `LICENSE` + `THIRD-PARTY-NOTICES.md` + CI/release workflows are ready to push and tag `v0.1.0`.
