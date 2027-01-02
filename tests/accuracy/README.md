# Accuracy on pages marked by people

Scores bleedability and four other extractors on [WCXB](https://github.com/Murrough-Foley/web-content-extraction-benchmark) (Murrough Foley, CC-BY-4.0): 2,008 pages of seven types with the main text marked. The pages belong to their publishers, so they are downloaded and never committed.

```sh
npm ci --prefix tests/accuracy
cargo build --release --manifest-path tests/accuracy/extractors/Cargo.toml --target-dir dist/acc-target
node tests/accuracy/fetch.mjs            # pinned commit, SHA-256 checked, about 465 MB in dist/wcxb
node tests/accuracy/selftest.mjs --bin dist/bleedability.exe
node tests/accuracy/score.mjs --bin dist/bleedability.exe
```

Scores and failure counts are kept in `dist/wcxb`. Changing the scorer, pages or annotations invalidates the cache for that split. Changing an extractor invalidates its own scores. The first run takes about four minutes, nearly all of it Defuddle. `--engines compat,default` takes about 15 seconds.

## Split rule

- **Development:** the benchmark's own `dev/` folder, 1,497 pages. Rules may be written after looking at these.
- **Held out:** its `test/` folder, 511 pages. Nobody opens these pages, their marked text or their per-page scores. `score.mjs --split test` prints totals only, and is run once before a batch of rule changes and once after it. A rule is never kept, dropped or adjusted because of the held-out result.
- 345 of the held-out pages come from hosts that do not occur in the development part. They get their own line.

Neither part was used for tuning before 2026-12-28.

## Which F1

`--metric words` (default) is the definition in the benchmark's paper and `evaluate.py`: lower-cased `\w+` words with their counts, averaged over pages. The figures the benchmark publishes were made differently. On the five pages whose results it releases, its precision and recall follow exactly from comparing sets of words split at white space, and that is `--metric published`. With it, on the development part:

| Extractor | Published | Here, `published` | Here, `words` |
|---|---:|---:|---:|
| rs-trafilatura 0.2.2, told the page type | 0.859 | 0.859 | 0.847 |
| rs-trafilatura 0.2.2, guessing it | - | 0.856 | 0.847 |
| dom_smoothie 0.17.0, raw text | 0.762 | 0.762 | 0.769 |
| Readability.js at `ab4027a`, raw text | 0.675 | 0.744 | 0.765 |

The published Readability figure is not reproduced. `--compat` gave the same text as Readability.js on jsdom on all 247 development pages compared, so the published run must have used something else. readability-lxml, a Python program of the same name, gives 0.626 to 0.640: close for articles and forums, not for the other types.

`score.mjs` lets rs-trafilatura guess the page type, as a user would, and uses the current dom_smoothie 0.20.0 with formatted text. dom_smoothie returns an error on 28 development pages, which count as empty.

## Results on 2026-12-30

F1 (`words`), averaged over pages. "Default before" preserves the earlier measurements from before the rules written from the development pages. The `--compat` column was measured on 2026-12-31, the default column on 2027-01-01, the other extractors on 2026-12-29.

On 511 held-out pages, the default of 2027-01-01 beat `--compat` by 0.0639 (95% interval 0.0469 to 0.0814). It scored higher on 230 pages and lower on 67. Before the new rules the difference was +0.018 (0.011 to 0.028).

We checked held-out totals for seven builds on 2026-12-28, then once more on 2026-12-29 to verify the updated test dependencies, then once on 2026-12-30 and for five builds on 2026-12-31, each after a batch of rules written from the development pages. The default scores recorded before those six batches were 0.873, 0.8778, 0.8808, 0.8834, 0.8860 and 0.8861. The split rule calls for fewer checks. Two more checks on 2026-12-31 compared a rule for pages made of sections with the build before it: it raised the development score from 0.8515 to 0.8526 but lowered the held-out score from 0.8861 to 0.8856, so we dropped it. On 2027-01-01 we checked once, after the rules for buyers' reviews and forum labels: 0.8867 before, 0.8870 after. A second check that day followed the rules for card pictures and repeated picture lines, and gave 0.8911. A third followed the rules for lists of sections and for sections in a post, and gave 0.8916. A fourth followed the rules for headings, buttons that open an answer and the JSON of widgets, and gave 0.8920. Only totals were printed. Apart from that rule, none was chosen or changed because of them. Repeated checks make this weaker evidence than a single look. One more check followed the rules for short page-frame blocks, dish menus and bylines: 0.8920 before, 0.8922 after, with precision up from 0.8679 to 0.8703 and recall down from 0.9521 to 0.9498. That is no real change overall, although the development score rose from 0.8609 to 0.8629. We repeated that check after a correction that keeps headed sections named after their subject, which left the held-out totals the same.

| Page type | Pages | `--compat` | default before | default | dom_smoothie | rs-trafilatura | defuddle |
|---|---:|---:|---:| ---: |---:|---:|---:|
| all | 511 | 0.8281 | 0.846 | 0.8922 | 0.8409 | 0.8905 | 0.8643 |
| article | 257 | 0.9348 | 0.948 | 0.9483 | 0.9441 | 0.9512 | 0.9454 |
| documentation | 42 | 0.8856 | 0.909 | 0.9403 | 0.9006 | 0.9730 | 0.9577 |
| service | 59 | 0.8022 | 0.813 | 0.8632 | 0.8122 | 0.8321 | 0.7808 |
| forum | 51 | 0.7065 | 0.737 | 0.8569 | 0.7086 | 0.8361 | 0.8030 |
| collection | 34 | 0.5687 | 0.571 | 0.7280 | 0.6117 | 0.7746 | 0.6982 |
| listing | 40 | 0.6333 | 0.640 | 0.7472 | 0.6444 | 0.7477 | 0.6522 |
| product | 28 | 0.6317 | 0.705 | 0.8367 | 0.6653 | 0.7767 | 0.7730 |
| hosts not in dev | 345 | 0.8483 | 0.864 | 0.9079 | 0.8568 | 0.9044 | 0.8763 |
| precision | | 0.8614 | 0.860 | 0.8703 | 0.8804 | 0.8941 | 0.8700 |
| recall | | 0.8556 | 0.883 | 0.9498 | 0.8576 | 0.9260 | 0.9059 |

Development, 1,497 pages. These scores are not evidence for unseen pages: the new rules were written from them.

| Page type | Pages | `--compat` | default before | default | dom_smoothie | rs-trafilatura | defuddle |
|---|---:|---:|---:| ---: |---:|---:|---:|
| all | 1497 | 0.7692 | 0.803 | 0.8629 | 0.7820 | 0.8471 | 0.8136 |
| article | 793 | 0.9249 | 0.934 | 0.9513 | 0.9319 | 0.9336 | 0.9304 |
| documentation | 91 | 0.9095 | 0.926 | 0.9402 | 0.9134 | 0.9385 | 0.9315 |
| service | 165 | 0.7220 | 0.745 | 0.8217 | 0.7400 | 0.8247 | 0.7487 |
| forum | 113 | 0.4781 | 0.705 | 0.7960 | 0.4857 | 0.7596 | 0.6520 |
| collection | 117 | 0.4727 | 0.510 | 0.6861 | 0.5112 | 0.6719 | 0.5841 |
| listing | 99 | 0.5213 | 0.529 | 0.6929 | 0.5348 | 0.6686 | 0.5709 |
| product | 119 | 0.4639 | 0.519 | 0.6505 | 0.4935 | 0.6355 | 0.6158 |
| precision | | 0.8092 | 0.818 | 0.8393 | 0.8318 | 0.8528 | 0.8365 |
| recall | | 0.8053 | 0.852 | 0.9309 | 0.8043 | 0.8963 | 0.8538 |

On its own, dropping the JSON of widgets lowered the development total from 0.8605 to 0.8604, all of it from page 0655. Its reference text contains 33 KB of raw JSON, which the output no longer repeats. Against the same reference without that JSON, the page went from 0.164 to 0.671. The reference and the scorer are unchanged.

Text output writes `[image: description]` for a picture, and the marked text has no such lines. With `--no-images`, a build of 2026-12-31 without the rule for pages that list stories scored 0.8603 on the development pages (precision 0.8544, recall 0.9128). The tables keep the scores of plain default output.

On held-out pages, default and rs-trafilatura are level overall (0.8922 to 0.8905, too close to rank). Default leads on service pages (0.8632 to 0.8321), forums (0.8569 to 0.8361) and products (0.8367 to 0.7767). It trails on documentation (0.9403 to 0.9730) and collections (0.7280 to 0.7746), and is close behind on articles (0.9483 to 0.9512) and listings (0.7472 to 0.7477). Default scores above Defuddle overall (0.8922 to 0.8643), and Defuddle leads on documentation. Default has the highest recall of the five. Its precision is below that of the other three tools: it keeps more text and more clutter.
