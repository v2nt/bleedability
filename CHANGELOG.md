# Changelog

Notable changes to bleedability. Versions follow semantic versioning; while pre-1.0, minor versions may change CLI flags or JSON fields.

## [Unreleased]

## [0.2.0] - 2027-01-01

### Highlights
- Default mode keeps more of the page that belongs to the article: FAQ questions, fold-out sections, closed accordions and tabs, and hidden main columns.
- Default mode removes more clutter: forum post labels, related and similar lists, author boxes, button labels and in-page tables of contents.
- Forums, discussions, list pages and pages without `<main>` lose far less of their content.
- Less time on large hostile pages: 10 MiB of empty `<p>` takes about 1 second instead of 20.
- Building from source needs Blood 0.0.30.
- Faster programs: releases are now built from a profile, about 10% fewer CPU cycles on mixed pages.
- `--dir` needs about a tenth less committed memory: the largest pages of a batch are no longer all converted at once.

### Changed
- Building needs Blood 0.0.30, and on 64-bit ARM outside Windows Clang 18 (Apple Clang 17) or newer. `package.blood` now declares `ffi: Ffi {}`, which Blood asks for since raw file handles need `std.os.Libc`, so a Blood package that depends on bleedability must set `allow_ffi: true` on it.
- Release programs are built with full link-time optimisation and a profile of the 130 test pages (`scripts/build.sh`). Link-time optimisation takes about 6% fewer CPU cycles on those pages, and the profile about 10% fewer on 1,497 others (Windows x86_64), for a program about 8% larger. The output is the same. A plain `blood build` still works.
- `-h` prints the help, like `--help`.
- Default mode uses less CPU with the same output: about 3% fewer cycles on the test pages, 3% to 9% fewer instructions on documentation, listing and product pages, and about 20% less time on a page made of empty `<p>` elements.

### Fixed

#### Headings, sections and hidden text
- FAQ questions and the titles of fold-out sections are kept as headings when they are buttons.
- A section heading that says much the same as the title, or whose generated id contains a word like "media" or "related", is kept, as is a subheading beside a picture in a block classed "header" or one that links to itself while the article's text links to it (Readability [pull request 1060](https://github.com/mozilla/readability/pull/1060)).
- Closed accordions and tabs, closed answers that follow their question, sections that stand two by two, text beside a picture, shops' category texts, Drupal fields without a label and Elementor's separate heading and paragraph blocks are kept.
- A hidden element that holds more than two thirds of the page, or a hidden main column with most of the running text, is shown unless it is a dialog or a menu.
- A sentence in a link or paragraph with `aria-hidden="true"` is kept.
- Of two equal titles in a row one is kept.

#### Finding the article
- Articles and main columns are kept when a block is named `banner`, `community`, `extra`, `footer`, `header`, `media` or `sidebar`.
- The block that Elementor, Divi, Mediavine, Shopify, tagDiv or Squarespace marks as the post wins over longer comments or stories beside it, and `instapaper_body` is followed before unlikely blocks are let back in (Readability [pull request 1057](https://github.com/mozilla/readability/pull/1057)).
- List pages, pages without `<main>`, pages of few words, undated pages made of sections and WordPress archives are no longer cut down to a small part, a header or the description alone.
- A `schema.org/Product` description is no longer replaced by a larger block when it is short.
- A tag manager's `<noscript><iframe … /></noscript>` no longer loses the rest of the page.
- The cookie notices of several more consent services are no longer returned as the article, and a front page no longer starts with the list of the site's sections.

#### Forums and discussions
- Threads are found by `DiscussionForumPosting` JSON-LD, by reply ids such as `reply-body-12`, and on saved old Reddit and Lemmy pages by their classes. Mumsnet threads no longer stop after the first post.
- More replies are kept, including old Reddit's, short XenForo posts and the opening post and commit, pull request and issue lines of GitHub issues.
- Labels around posts are dropped: thread status, post counts and join dates, ranks, edit dates, like and vote counts, sort controls, "Similar threads", Invision topic summaries and Stack Exchange's login prompt.

#### Page furniture
- Lists of related, similar or recommended goods and stories are dropped, also under the common headings of twelve other languages, beside a "Sponsored" label and beside short descriptions.
- Standalone button labels and notes ("Back to top", "Loading...", "Add to cart"), widget JSON, in-page tables of contents, narrow link columns, single-paragraph signatures and author notes, short author boxes, rated buyer reviews below a longer description and Steam's customer reviews are dropped.
- A block of several texts that appears twice, such as a telephone and a desktop copy, is kept once. Code, formulas, tables and quotations are left alone.
- Small `d-none` elements count as hidden, so Stack Exchange pages no longer print `$\begingroup$` and stray dates.

- Short blocks whose class or id names a part of the page's frame are dropped: menus, navigation, legal notes, action bars, badges and author boxes. A headed section with a sentence of its own and no controls stays, as in a manual's part about its buttons.
- Manuals keep their sections about sidebars, pagination, comments and the like. Documentation tools name a section after its heading, and such an id no longer counts as the name of page furniture when two neighbours are named the same way. The Linux kernel's guide to patches had lost "Respond to review comments".
- The dishes of a restaurant's menu are kept when their blocks are named "menu".

#### Metadata, links and formats
- A date, a number, a copyright line or a bare "Written by" is no longer reported as the byline, and a date after the writer's name is cut.
- The lines of a label in an SVG drawing no longer run together in Markdown and text.
- The publication date is also read from `itemprop="datePublished"`, Dublin Core tags or the only `<time>` beside the title, and from JSON-LD with a line break inside a string.
- A sentence about the author is no longer taken as the byline and removed from the text, and Stack Exchange badge counts stay out of the byline.
- A `<base href>` inside the article sets the address of relative links, and one inside `<noscript>` no longer counts. `--compat` follows Readability.
- Text output no longer repeats `[image: description]`, and product lists keep the first picture of each card.
- More MathML without TeX is converted, and sidenotes (with or without checkboxes, including Tufte CSS) no longer run into the sentence.
- `--compat` writes a `<pre>` that starts with a newline as Readability does.

#### Speed on hostile pages
- A page without any text is given up at once: 10 MiB of empty `<p>` takes about 1 second instead of 20.
- A short page is not retried once an attempt has returned all of it: 10 MiB of one-word `<p>` takes about 4 seconds, not 12, and a third less memory.
- Several checks made on every element no longer copy its classes, style or text.

### Development
- CI retries its downloads after any connection failure and also tests the npm package on Node 26. The release workflow checks that the tag matches every place the version is written.
- GitHub Actions and test dependencies are updated; the mutation test no longer grows in memory; `tests/bench/deps.mjs` times the JavaScript reference tools in more detail ([results](tests/bench/deps.md)).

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
