# Bleedability adversarial review

Reviewed `844666c` on Windows x64 with Blood 0.0.25, Node 24.20.0, Readability 0.6.0, jsdom 26.1.0 and markdown-it 14.1.0. Line numbers refer to that commit. This is a findings log. The extractor, fixtures and gates are unchanged.

**Fix file handling and success reporting first.** A conversion can replace its source file. Strict mode can accept an empty document. The default Markdown output loses images, working links and table structure even on pages with perfect text scores. CI currently runs zero mutated variants.

High priority means possible data loss, false success or large silent omissions. Medium means wrong output in a narrower case, a defensive gap or a misleading check. Low means interoperability or maintenance friction. Reproduced observations are distinguished from source review and proposed safeguards.

## What matched

I compared all 130 sources with the live library and the saved snapshots. Full JSON matched article presence, ordered `textContent` and UTF-16 length on **130/130**, including whitespace. All 130 returned articles. The seven metadata strings agreed after treating absent and empty strings alike. The only strict metadata differences against snapshots were three titles represented as null instead of an empty string on `005-unescape-html-entities`, `ol` and `reordering-paragraphs` (`src/render.blood:63`).

Raw HTML matched on 56/130. Parsing both fragments into separate jsdom divs and comparing their `innerHTML` raised that to 88/130. Escaping and comment differences count here. The 42 remaining differences do not imply 42 broken articles. Eight pages had different element sequences, all accounted for by removed meta elements. Four had different ordered `src` or `href` attributes. See U3 below.

## File handling and success signals

| ID | Priority | Evidence and consequence | Recommended check or change |
|---|---|---|---|
| F1 | High | In a disposable directory, passing the same HTML path as FILE and `--out` returned 0 and replaced the HTML with Markdown. `src/cmd.blood:198–224` checks neither path equality nor file identity. Batch mode has overlap checks. | Reject input aliases before writing. Cover equivalent relative paths and existing file identities. Require an explicit option for intentional in-place conversion. |
| F2 | High | Empty stdin with `--strict --format json` returns 1 and no stdout. Adding either `--metadata-only` or `--char-threshold 0` returns 0 and `ok=true`. The latter gives length 0 and empty bodies. The fast path always succeeds and zero makes the first empty candidate sufficient (`src/extract.blood:38–41,58–64,82–97`). | Require evidence of an article for strict success or reject incompatible options. Exercise both single and batch paths. Mozilla uses its default threshold for zero. |
| F3 | High | `--metadata-only` changed at least one field on **84/130** pages. It dropped 34 of 76 bylines, 47 of 128 excerpts and 17 of 17 directions. Examples include `001`, `base-url` and `rtl-1`. The early return precedes scoring and paragraph fallback (`src/extract.blood:38–41,85–90`). | Either return the same metadata as full extraction or label this as a partial metadata scan. Compare both modes field by field. |
| F4 | High | Batch traversal converted a page 64 directories down, silently omitted its sibling one level deeper and exited 0. The depth guard skips subtrees without setting `failed` (`src/cmd.blood:6,449–490`). | Report the skipped path, count and failure status. Test both sides of the boundary. |
| F5 | Medium | With empty `story.htm` and readable `story.html` under `--strict`, neither produced output. The second error says another input already produced `story.md`. The name is reserved before any read, extraction or save (`src/cmd.blood:521–552`). Case folding is unconditional. | Preflight collision groups and report every source and target. Distinguish collisions from successful writes. Document same-stem extensions and case-sensitive filesystems. |
| F6 | Medium | A failed strict run left an existing output intact. A non-strict empty input replaced it with zero bytes and returned 0. A batch may contain old and new files after a partial failure. `src/cmd.blood:198–224,521–558` gives no per-file success manifest. | Document replacement semantics. Offer no-clobber and a machine-readable list of written, failed and skipped inputs. |
| F7 | Medium | README and help describe a minimum. `<p>Hi</p>` passed `--strict --char-threshold 5000` with length 2. The threshold ends retries early, then the longest nonempty candidate wins. This agrees with Readability for positive thresholds. | Describe the retry target. Keep a true minimum-length filter separate. Document UTF-16 units and normalized candidate length versus raw output length. |
| F8 | Low | A document containing only `<svg><text>Diagram</text></svg>` returned an article of length 7 with empty Markdown. A title-only document had `ok=false` but retained a title. `ok` describes extraction and says little about the selected representation. | Document the result schema, nullable fields and empty-output cases. Test selected output as well as extraction status. |

## Content and interoperability

| ID | Priority | Reproduced finding | Where to act |
|---|---|---|---|
| C1 | High | `lazy-image-2` has 56 images with alt text and `srcset` alone in extracted HTML. Markdown rendered **zero** images. None of the complete alt strings survived. A simple two-density image also disappeared. | `src/serialize_md.blood:825–834` requires `src`. Select a permitted responsive candidate or preserve the label. Include `picture` and source-only cases. |
| C2 | High | In `ietf-1`, HTML has 218 links and rendered Markdown has 14. The other 204 occur inside preformatted text. An inline `code` wrapping a link also loses its destination. | `src/serialize_md.blood:198–214,663,734` emits code as text. Preserve code bytes and consider a separate references list. Document the distinction between links inside and around code. |
| C3 | High | Of 1,406 fragment links in extracted HTML, 1,330 had a matching nonempty literal ID in the same article. Default markdown-it rendered 1,262 fragment links with **zero** matching IDs. A link to `#sec` followed by a heading with `id="sec"` and text “Key facts” illustrates why automatic slugs may also miss. | `src/serialize_md.blood:117–124,198–202`. Define a renderer and anchor policy. Check destination existence after rendering. Counts exclude named anchors, percent decoding and renderer plugins. |
| C4 | Medium | 31 HTML tables became 19 rendered tables. Cells went from 1,089 to 833. `links-in-tables` went from 28 cells to zero, `wikipedia-2` from 232 to 35, and `lwn-1` from 290 to 296. Flattening and padding both occur. Counts measure structure, not missing words. | `src/serialize_md.blood:149–193,872–902`. Test row and header associations, spans and captions. Provide a documented fallback for tables Markdown cannot express. |
| C5 | Medium | Both Markdown and text renumbered a reversed list starting at 4 with a second item value of 2 as 4, 5, 6. Start 0 became 1. HTML retained the attributes. Round-trip list items fell from 1,125 to 1,121 across `nytimes-3`, `nytimes-4` and `wikipedia-2`. | `src/serialize_md.blood:143–156,331–344,848–857`. Preserve explicit values as labels where the renderer would renumber them. |
| C6 | Medium | Plain text turns `Step <del>do not</del> continue` into “Step do not continue.” Both text and Markdown turn superscript square metres into `m2`, concatenate ruby base and pronunciation, and omit SVG chart text. Text drops image alt text and quote markers. | `src/serialize_text.blood:4–6` shares the Markdown walker. Decide which annotations require explicit text equivalents. Prefer HTML for semantic fidelity. |
| C7 | Medium | 201 adjacent `<p>word</p>` elements yielded 201 visible words, 804 UTF-16 units and **one** minute at the documented 200 words/minute. Raw DOM text concatenates blocks. The reading-time unit test uses spaces. | `src/extract.blood:91–96,115–132`. Preserve parity text but count words using block boundaries. Add mixed CJK, punctuation and unspaced-language cases. |
| C8 | Medium | With a marker paragraph between long paragraphs, `display:/**/none` retained the marker only in Bleedability. `Display:NONE` retained it only in jsdom/Readability. Misplaced table text appeared before the cell here and after it in jsdom. | `src/heuristics.blood:274–297`, `src/dom.blood`. Test CSS comments, case and malformed tables. These are reference differences. The reference may itself diverge from browsers. |
| C9 | Medium | A valid JSON-LD Article with headline “Title” and an unrelated 135-level nested array lost the headline. Readability retained it. | `src/metadata.blood:8,536–543`. Keep the depth guard, report fallback and test the boundary. |
| C10 | Medium | Two bundled expected titles differ from **both** engines. `mercurial` loses the “Evolve” prefix and `title-en-dash` keeps the site suffix. On `mathjax`, expected HTML has 774 non-whitespace text units versus 479 extracted, including missing equation terms. | Reconcile the expected files with the pinned oracle version. Track human expectations separately from emulation. These are shared discrepancies, not port regressions. |

### URLs, encoding and output policy

* **U1 · Medium.** With an absolute base of `https://news.example/posts/` and link `older`, omitting `--url` leaves `older` unchanged. With a document URL, a malformed base containing a space still leaves the link relative while jsdom falls back to the document URL. A base of `https://%65xample.com/data/` also left it unresolved where jsdom produced `https://example.com/data/older`. See `src/clean.blood:606–641` and `src/url.blood:1–38,155–204`. Honor usable absolute bases, validate fallback and document host normalization limits including IDNA and IP literals. Batch mode applies the same URL to every file.
* **U2 · Medium.** In byte-input tests, Shift_JIS `93 FA 96 7B` became replacement characters and a brace instead of 日本. Windows-1251 `CC E8 F0` lost Мир. ISO-8859-15 `A4` became ¤ instead of €. The last label matches the Latin-1 substring check. Windows-1252 smart quotes worked. Compare to jsdom given a Buffer with a matching charset meta tag. The repository oracle reads UTF-8 strings first, so it cannot measure this. See `src/cmd.blood:270–309`. Parse complete labels and document transcoding or warn on lossy decoding.
* **U3 · Low.** Intentional filtering removed a blob media source on `bug-1255978`, SVG data source on `data-url-image`, local file source on `hukumusume` and `about:blank` link on `firefox-nightly-blog`. Code language classes survived on `ars-1` and `v8-blog`. Track policy differences separately and preserve fallbacks. Do not weaken filtering to chase serialized equality.
* **U4 · Medium.** `--no-images` left inline SVG and a video poster URL in HTML, a caption without its image and an empty paragraph. `src/clean.blood:753–771` removes img and picture after empty-paragraph cleanup. Specify the flag's scope and test residual image-bearing elements.

## Defensive review

The existing hostile suite passed 111/111. The 30-second Blood fuzz run passed 211 generated cases in one seeded test. Its eleven ordinary tests were outside fuzz mode and run by the regular suite. These results do not establish browser safety or a general resource bound. No exploit or confirmed script execution is claimed.

* **D1 · High for applications embedding HTML.** README line 62 offers CSP or sanitization. Use a dedicated sanitizer at the final rendering boundary, with CSP as an additional control, as recommended by [Mozilla](https://github.com/mozilla/readability#security) and [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html#html-sanitization). The corpus output retained 45 iframes on eight pages, 27 SVGs on five and five style attributes on two. Extraction itself does no fetching. A reader displaying the result needs an explicit remote-resource and embed policy. `--no-images` is insufficient for offline or privacy-sensitive display.
* **D2 · Medium, source review.** The video heuristic, article cleanup, HTML writer and Markdown destination writer have distinct responsibilities and URL checks (`src/clean.blood:281–310,694–771`, `src/serialize_html.blood:75–103`, `src/serialize_md.blood:782–814`). The public HTML writer accepts an arbitrary document, while extraction runs additional cleanup. Document the required processing order and test policy consistency across all public render paths. Treat video recognition as an extraction heuristic only.
* **D3 · Medium, source review.** Input is fully buffered. The API exposes no byte, node, output, elapsed-time or cancellation limit (`src/cmd.blood:179–205`, `src/types.blood:54–59`). Readability offers `maxElemsToParse` once a DOM exists. Add explicit budgets before and during parsing and distinguish budget exhaustion from no article. The existing deep-table test took 5.07 seconds here under concurrent suite load.
* **D4 · Medium, source review.** `src/cmd.blood:227–266` checks temporary names separately from creating them, treats lookup errors as availability and stops searching at 1,000. Non-regular destinations bypass the rename path. Use exclusive creation, fail cleanly on lookup errors or exhaustion, and document supported destination kinds and replacement permissions. Concurrency, link handling and filesystem-specific guarantees need dedicated verification. The existing concurrency test requires only one successful writer.
* **D5 · Medium, source review.** Depth 512, formatting list 24, a formatting reconstruction budget, 256 merged attributes, JSON depth 128 and conditional-cleaning work limits can change results silently (`src/dom.blood:7–8,154,253–272,1185`, `src/clean.blood:394–460,645–664`). The two-million limit sums subtree sizes for certain candidates per call. It does not count all visits or cap total work. Keep the limits and expose which ones fired.

## Performance and integration

**P1 · Medium.** For an application already running Node, starting a CLI per small article can be slower. These local medians measure integration choices. They do not isolate the Blood library. The README measures cold processes and a batch, which remain useful separate workloads.

| Input bytes | Fresh native CLI, stdin and JSON | Warm Node, new jsdom and Readability | Readability on a prepared DOM |
|---|---:|---:|---:|
| 756 | 6.81 ms | 3.71 ms | 0.97 ms |
| 15,120 | 7.71 ms | 5.67 ms | 1.84 ms |

I timed 25 calls after four warmups with `performance.now()`. One paragraph was `<p>` plus seven repetitions of “The old station reopened on Monday, bringing a service back to the community after several months of work. ” including the trailing space, then `</p>`. The second case repeated that paragraph 20 times. Both used `https://example.com/`. The native measurement includes synchronous spawn and JSON parsing. Warm Node includes closing the window. Prepared documents were fresh for each parse and constructed outside timing. This is one Windows run without confidence intervals.

| ID | Priority | Cost and evidence | Next measurement or change |
|---|---|---|---|
| P2 | Medium | Every successful full extraction builds raw text, reading time, HTML, Markdown and plain text before format dispatch. Plain text repeats the Markdown walk. Even JSON discards that plain text (`src/extract.blood:91–96`, `src/render.blood:8–18`). | Request only the needed representations. Profile allocations per format and check byte parity. On `wikipedia`, text took 17.23 ms for 29,941 output bytes and JSON 18.13 ms for 215,894. Medians of 15 stdin calls after four warmups, with no URL. |
| P3 | Medium | Up to four parses and preparations occur while retaining the best tree. Setting the threshold to 10,000,000 raised the same text run to 40.95 ms and changed the output to 34,118 bytes. Metadata-only took 9.75 ms and still parsed the DOM (`src/extract.blood:24–82`). | Profile retries separately. Consider reusing immutable parse results while preserving root scores and detached-node semantics. The threshold comparison changes selection as well as work. |
| P4 | Medium | Scoring materializes normalized text, scans for length and commas, then rescans subtrees for density. Conditional cleanup allocates arena-sized vectors per applicable tag and performs repeated walks. URL resolution repeatedly cleans the base (`src/score.blood:242–294`, `src/heuristics.blood:83–143`, `src/clean.blood:394–460,492–521`, `src/url.blood:8–15`). | Profile before caching. Combine compatible scans, reuse scratch space and prepare the base once. Invalidate summaries on tree edits. No measured speedup is assumed. |
| P5 | Low | Batch lists the root twice, collects and sorts every filename, then processes serially (`src/cmd.blood:449–525`). The quickstart lacks a persistent per-request interface, so independent callers can pay startup repeatedly. | Measure directory size, peak memory and time to first output. Preserve deterministic collision handling if streaming. |
| P6 | Low | Benchmark scripts give the native CLI no URL while Node supplies a default. Native JSON also generates Markdown, Node pretty-prints, and the corpus layouts differ. Windows peak working set is sampled on one short process. The shell script reads Linux `/proc/cpuinfo` under `set -euo pipefail` before its macOS fallback. | Align URLs and outputs, record warm and cold distributions and batch peak memory. Guard the Linux-only command and test macOS. See `tests/bench/bench.ps1` and `tests/bench/bench.sh`. The original hyperfine measurements were not repeated. |

**P7 · Medium.** The [Readability API](https://github.com/mozilla/readability/blob/0.6.0/README.md#api-reference) and installed declarations include a readerability precheck, visibility callback, debug option, candidate count, class retention, custom serialization, JSON-LD opt-out and video policy. The public extraction options here cover URL, retry threshold, images and metadata only. Consumers with a prepared or modified DOM must supply HTML to `extract`. Eight fixture metadata files say `readerable=false` even though both parsers produce articles. That field predicts suitability and is distinct from parse success. Document the API differences and prioritize the precheck and resource controls.

## Where the tests overstate coverage

**T1 · High.** CI passes `--rounds 1`. The loop starts at zero and round zero applies no edits (`.github/workflows/ci.yml:92`, `tests/oracle/mutate.mjs:30–33,92–95`). The README reproduction command also defaults to one. Run actual changed inputs and assert a minimum count of distinct changes. Keep the baseline separate.

With seed 73 and four rounds, the harness reported **520 comparisons, 0 crashes, 517 exact field matches and 491 normalized HTML matches**. There were 130 baseline runs and 390 mutation attempts. Of the attempts, 14 produced the original bytes and one duplicated a changed variant of the same page. That leaves 375 distinct changed inputs by page. All three mismatches survived whitespace removal and had identical lengths to the reference.

| Case | First differing UTF-16 offset, zero-based | Token F1 | Difference |
|---|---:|---:|---|
| `002-1` | 2,595 | 0.998077 | Code around request headers and body |
| `lwn-1-1` | 28,025 | 0.999586 | Date placement after the byline |
| `wikipedia-2-3` | 185,012 | 0.999920 | Citation and retrieval date ordering |

* **T2 · High.** The snapshot gate silently skips missing file pairs. It considers process and JSON success to be `ok`, omits article-status comparison, awards missing reference bylines and site names automatically and gates only crashes and mean token F1. It has no child timeout. Tokens ignore ordering, case, punctuation and markup. The median takes the upper middle score and individual scores are rounded before aggregation (`tests/oracle/compare.mjs:26–55,63–115,140`). Require a complete manifest and timeouts. Gate ordered text, negatives, nullable metadata and semantic structure separately. Current exact text parity was independently verified.
* **T3 · Medium.** The mutation harness skips reference exceptions, changes the reference class policy, filters reference HTML and excludes HTML from the exact-match gate. It collapses falsy values to null. Null reference articles cannot increment `sameHtml`. The README's historical 2,340 comparisons lack recorded seeds, changed-input counts and a result artifact (`tests/oracle/mutate.mjs:51–82,99–138`, `README.md:46`). Publish all denominators and pin an independent source set. This review does not reproduce or refute that historical run.
* **T4 · High.** The Markdown suite reported image F1 1.0000 while default rendering retained 633 of 698 image elements by count. It counts only images with `src`, excludes links inside pre, coalesces adjacent equal links and disables renderer URL validation. It derives expectations from Bleedability's own HTML and gates only mean text, raw HTML differences and failures (`tests/markdown/roundtrip.mjs:10–19,29–68,107–116`). Add DOM-based checks for responsive images, labels, exact code, fragment targets and table relations. Use production renderer defaults as a separate test.
* **T5 · Medium.** The passing round-trip run scored mean text 0.9997, link order 0.9692 and cell count 0.9585. Eleven pages had text differences. `embedded-videos` scored 0.984 on text, `gitlab-blog` 0.714 on links and `002` 0.765 on preformatted blocks. The mean hides local losses. Add per-page floors and review expected exceptions. Rendered element counts can change through merging, padding and converting media into links.
* **T6 · Low.** Repository guidance uses a 0.85 mean gate while CI and the plan use 0.90. The plan also names median and metadata goals absent from the gate. Host services are provided in main, but file and stdio calls live in cmd. Metadata uses a plain map with restricted recognized keys and a special five-name second decoding pass (`src/metadata.blood:21,144–204,213–274`). Document these exceptions to the repository's map and entity rules. No collision weakness was demonstrated.

## Reproduction

From the repository root with the versions above and the locked oracle and Markdown dependencies installed, run the existing suites in PowerShell.

```powershell
blood check
blood lint --dead
blood test
blood test bleedability.extract_tests --fuzz 30s
blood build bleedability.main -o dist/bleedability.exe
node tests/oracle/compare.mjs --bin dist/bleedability.exe --fixtures tests/fixtures/test-pages --oracle tests/oracle/snapshots --min-f1 0.90
node tests/oracle/mutate.mjs --bin dist/bleedability.exe --fixtures tests/fixtures/test-pages --rounds 4 --seed 73 --min-exact 95
node tests/hostile/hostile.mjs --bin dist/bleedability.exe
node tests/markdown/roundtrip.mjs --bin dist/bleedability.exe --min-text-f1 0.99
```

The following read-only comparison reproduces the metadata and structure counts with the checked-in snapshots. Run as JavaScript on Node's CommonJS stdin from the repository root. All 130 fixtures use the default document URL.

```js
const fs = require("node:fs"), {execFileSync} = require("node:child_process")
const {JSDOM} = require("./tests/oracle/node_modules/jsdom")
const md = require("./tests/markdown/node_modules/markdown-it")()
const doc = new JSDOM().window.document
const totals = {}
function add(key, n) { totals[key] = (totals[key] || 0) + Number(n) }
function parse(html) {
  const d = doc.createElement("div")
  d.innerHTML = html
  return d
}
for (const name of fs.readdirSync("tests/fixtures/test-pages")) {
  const file = "tests/fixtures/test-pages/" + name + "/source.html"
  const ref = JSON.parse(fs.readFileSync("tests/oracle/snapshots/" + name + ".json"))
  const run = (...extra) => JSON.parse(execFileSync("dist/bleedability.exe",
    [file, "--url", "https://example.com/", "--format", "json", ...extra],
    {maxBuffer: 64 << 20, timeout: 20000}))
  const a = run(), m = run("--metadata-only")
  add("ordered", a.textContent === ref.textContent)
  add("partial", Object.keys(m).some(k => a[k] !== m[k]))
  for (const k of ["byline", "dir", "excerpt"]) add(k, a[k] !== m[k])
  const html = parse(a.content)
  add("sameDOM", html.innerHTML === parse(ref.content).innerHTML)
  for (const [kind, d] of [["html", html], ["md", parse(md.render(a.markdown))]]) {
    for (const s of ["img", "a[href]", "table", "td,th", "li"])
      add(kind + " " + s, d.querySelectorAll(s).length)
    const ids = new Set(Array.from(d.querySelectorAll("[id]"), e => e.id))
    for (const link of d.querySelectorAll('a[href^="#"]')) {
      const id = link.getAttribute("href").slice(1)
      add(kind + " targets", !!id && ids.has(id))
    }
  }
}
console.log(totals)
```

Scope was local source review, the supplied corpus, controlled input variations and Windows execution. This does not cover arbitrary websites, independent browser rendering, every Markdown dialect, deployment permissions, sustained load, cross-platform releases or all possible vulnerabilities.
