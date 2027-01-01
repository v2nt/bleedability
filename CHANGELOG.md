# Changelog

Notable changes to bleedability. Versions follow semantic versioning; while pre-1.0, minor versions may change CLI flags or JSON fields.

## [Unreleased]

### Fixed
- Default mode keeps the questions of a FAQ and the titles of sections that fold out when they are buttons, as headings.
- Default mode keeps a section heading that says much the same as the title, such as "What is social shopping", and one whose generated id contains a word like "media" or "related".
- Default mode drops button labels and notes that stand alone, such as "Back to top", "Loading...", "Sponsored" or "Add to cart".
- Default mode drops a block that holds nothing but the JSON settings of a widget, as on some Amazon and Shopify pages.
- Default mode drops a list that links to the sections of the same page, with its heading, such as "Table of Contents" or "Jump to".
- Default mode keeps sections with a heading that stand two by two, and those of a post, such as the good and bad sides of each product in a comparison.
- Default mode drops a signature, a note about the writer or another block named as page furniture when it holds a single paragraph: the paragraph used to lose the name.
- Default mode drops "Similar threads" below a thread of short posts, the like counts of Discourse and the sort control of some XenForo forums.
- Text output in default mode no longer writes `[image: description]` twice in a row for the same description, or when the line before or the first text after the picture says the same.
- Default mode keeps the first picture of each card in a list of goods whose cards each have a row of pictures to leaf through.
- Default mode drops the "Customer reviews for ..." part of Steam pages, and finds a heading of reviews in a wrapper of its own.
- Default mode drops the summary that Invision forums put above a topic, with its most popular posts.
- Default mode drops the reviews of buyers below the description of goods when they carry ratings and the description is longer than they are.
- Default mode drops the labels around forum posts: thread status, the writer's post count and join date in phpBB, and the vote counts and buttons of old Reddit.
- Default mode finds a discussion saved from old Reddit or Lemmy by its page classes, without its address.
- A page that marks its goods with `schema.org/Product` microdata is no longer replaced by a larger block when its description is short.
- Default mode takes the block that Elementor, Divi, Mediavine, Shopify, tagDiv or Squarespace marks as the post, not longer comments or stories beside it.
- Default mode drops a list of goods, such as "Similar items", when a label such as "Sponsored" stands beside its heading.
- Default mode keeps short posts of a XenForo thread, and drops the post numbers, ranks and edit dates around them.
- Default mode reads the publication date from `itemprop="datePublished"`, Dublin Core tags or the only `<time>` beside the title when nothing else gives one, and reads JSON-LD with a line break inside a string.
- Several checks made on every element no longer copy its classes, style or text.
- Default mode returns the posts of a WordPress archive with the description above them, not the description alone.
- Default mode keeps a subheading in a block classed "header" when a picture stands beside it.
- Default mode keeps a sentence in a link or paragraph with `aria-hidden="true"`: that attribute only hides it from screen readers.
- Default mode finds a thread by the `DiscussionForumPosting` type in its JSON-LD, and replies by ids such as `reply-body-12`. Mumsnet threads no longer stop after the first post.
- Default mode shows a hidden element that holds more than two thirds of the page, which a script reveals later, unless it is a dialog or a menu.
- Default mode keeps one of two equal titles in a row, as product cards often have.
- A page with less text than `--char-threshold` is no longer tried again once an attempt has returned all of it. 10 MiB of `<p>` with a single word takes about 4 seconds, not 12, and a third less memory; the output is the same in both modes.
- Default mode drops a list of other goods, such as "Similar items" or "Customers also viewed", beside a short description, and when more wrappers stand around its heading.
- Default mode treats a small element with the class `d-none` as hidden, unless another class shows it on some screens. Stack Exchange pages no longer print `$\begingroup$` and the bare dates of dropped comments.
- When a page holds the same block of several texts, 300 bytes or more, twice, such as one copy for telephones and one for wide screens, default mode keeps the first. Code, formulas, tables and quotations are left alone.
- On a page that lists stories, products or papers, default mode returns all of `<main>` when it had found only a small part of it.
- On a page with no `<main>`, such as a list of jobs in a table, default mode returns the body without its header, footer and menus when it had found almost nothing.
- On an undated page made of sections, default mode returns the whole page when it had found only one short section of it.
- Default mode drops related lists whose heading stands in a wrapper of its own, and knows more English headings, such as "Similar threads" and "Read next".
- Default mode drops a short box about the author, such as `author-bio`, unless it is most of the page.
- Default mode drops the join date and message counts beside a forum post, and Stack Exchange's prompt to log in.
- Default mode no longer takes a sentence about the author as the byline, which also removed it from the text, and leaves Stack Exchange's reputation and badge counts out of the byline.
- A page without any text is given up at once, instead of after every attempt: 10 MiB of empty `<p>` takes about 1 second instead of 20.
- Default mode drops a list of cards under a heading such as "Related products" or "You may also like" that follows the text, also under the common headings of twelve other languages.
- Default mode drops a narrow column of links that was joined to the article, such as `content-3` beside `content-9`.
- Default mode no longer starts a front page with the list of the site's sections.
- Default mode keeps the opening post of a GitHub issue however short it is, and the lines that link a commit, a pull request or another issue.
- On a page of few words, default mode returns what `<main>`, or another block marked as the main one, says, not the header.
- Default mode converts more MathML without TeX: fenced and enclosed formulas, braces, underlines, prescripts, labeled rows and actions.
- Default mode moves sidenotes without a checkbox out of the sentence they stand in, to a paragraph below.
- Default mode keeps an article whose block is named `extra`, also beside a list of related cards.
- `--compat` writes a `<pre>` that starts with a newline as Readability does.
- Default mode looks for the article along the block that a page marks as `instapaper_body` before it lets unlikely blocks back in, so comments no longer join an article whose wrapper has `comment` in its name. Readability [pull request 1057](https://github.com/mozilla/readability/pull/1057).
- Default mode keeps a subheading made of a link to itself when the running text of the article links to it. Readability [pull request 1060](https://github.com/mozilla/readability/pull/1060).
- Default mode no longer returns the cookie notice of several more consent services as the article of a short page.
- Default mode keeps closed answers that follow their question, text laid out beside a picture, and the text that shops write about a category.
- Default mode keeps the text of Drupal fields without a label, of closed Kadence accordions, and of long blocks named `header`.
- Default mode keeps long passages of an article whose block has `media` in its name.
- Default mode finds more pages whose main column has a name with `header` in it.
- Default mode no longer loses the rest of a page after a tag manager's `<noscript><iframe … /></noscript>`.
- Default mode finds more articles whose main column has a name with `footer` or `sidebar` in it.
- Default mode keeps an article whose block is named `banner` or `community`, also beside a list of related cards.
- Default mode keeps a main column that stays hidden until a script runs, when it holds most of the page's running text.
- Default mode turns sidenotes marked up as in Tufte CSS into footnotes, instead of running them into the sentence.
- Default mode keeps the replies on more forum and discussion pages, including old Reddit, where each comment sits in a form.
- Default mode keeps the text in closed accordions and tabs.
- Default mode keeps short headings and paragraphs that Elementor puts in blocks of their own.
- A `<base href>` that the article itself holds now sets the address of relative links in default mode, as in a browser that runs scripts, so a `<base>` inside `<noscript>` does not count. `--compat` follows Readability: it ignores that base when the first attempt is long enough and uses it when every attempt is too short.

### Changed
- Building needs Blood 0.0.30, and on 64-bit ARM outside Windows Clang 18 (Apple Clang 17) or newer. `package.blood` now declares `ffi: Ffi {}`, which Blood asks for since raw file handles need `std.os.Libc`, so a Blood package that depends on bleedability must set `allow_ffi: true` on it.
- Release programs are built with full link-time optimisation, which takes about 6% fewer CPU cycles on the 130 test pages (Windows x86_64) for a program 1.5% larger. The output is the same.
- Default mode measures the whole page only when a block is long enough for it to matter, and no longer builds the names of elements without a class and id, which takes about 3% fewer CPU cycles on the same pages.
- Looking for elements that the page does not have no longer walks the page. A page made of empty `<p>` elements takes about 20% less time.
- Built with Blood 0.0.28. The output is the same.
- Default mode runs 3% to 9% fewer instructions on documentation, listing and product pages, because its longest lists of class names are now matched with tables. The output is the same.

### Development
- CI retries its downloads after any connection failure.
- GitHub Actions moved to the Node 24 releases of `checkout` (7.0.1), `setup-node` (7.2.0), `upload-artifact` (7.0.2) and `download-artifact` (8.0.2). The npm package is also tested on Node 26.
- Test dependencies: `markdown-it` 15.3.0, `markdown-it-footnote` 4.2.0 and `marked` 18.4.5. The Markdown round trip and the scale self-test give the same results as before.
- The mutation test lets jsdom free each closed window, so its memory stays flat over many rounds.
- `tests/bench/deps.mjs` times the JavaScript reference tools with two locked sets of their dependencies, one set after the other, and keeps import, parsing, extraction and serialization apart. [deps.md](tests/bench/deps.md) has the results for the jsdom 31 update.

## [0.1.0] - 2026-12-29

Initial public release.

### Highlights
- Port of [Mozilla Readability](https://github.com/mozilla/readability) (`main` at `ab4027a`, newer than `0.6.0`) to Blood `0.0.26`.
- Single native binary ([2.3 MiB on Windows x64](tests/bench/results.md)) with no Node.js or browser DOM dependencies.
- The Linux programs (x64 and arm64) need glibc 2.34 or newer: Ubuntu 22.04, Debian 12, RHEL 9 or later. Alpine (musl) is not supported.
- Pure core library (`caps: []`) with file, stdio, and clock effects isolated in `src/cmd.blood`.

### Two extraction modes
- **Default:** Readability's algorithm plus fixes for 124 upstream issues and pull requests, including recovered headings, captions, introductions, footnotes, declarative shadow DOM, better bylines, lazy media, and stricter `--check` for teaser-card index pages.
- **`--compat`:** reproduces Readability `ab4027a` without those additions.
- Default mode keeps linked entries on listing and collection pages and preserves word boundaries around removed inline controls.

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
- Mutation differential: 780/780 exact comparisons across two seeds and three rounds, 726/729 normalized HTML matches, 0 crashes (`tests/oracle/mutation-report.json`).
- 306/306 live pages from upstream issues matched on exact text in `--compat` (measured on an earlier build).
- All 757 upstream issues and open/closed PRs triaged in [`docs/upstream-status.md`](docs/upstream-status.md) (124 implemented, 65 declined with a reason, 74 not checkable because the page is gone or was never named).
- Hostile input suite (`tests/hostile/hostile.mjs`), Markdown round-trip suite (`tests/markdown/roundtrip.mjs`), CLI end-to-end suite (`tests/cli/cli.mjs`), and extraction fuzz tests.
- 99,923 public web pages read in both modes without a crash or a hang, and the output of 9,986 others checked by `tests/scale`.
- Word F1 of 0.8736 on 511 held-out pages of seven types, against 0.8281 for `--compat` (`tests/accuracy`).
- The full test gate passes on Windows x86_64, Linux x86_64, Linux arm64 (in a virtual machine) and macOS arm64. The CI workflow has not been run yet.

### License
- MIT; Mozilla Readability is Apache-2.0 (`THIRD-PARTY-NOTICES.md`).
