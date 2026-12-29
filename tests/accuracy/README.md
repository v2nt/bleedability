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

## Results on 2026-12-28

F1 (`words`), averaged over pages. "Default before" is the same mode before the rules written from the development pages.

Held out, 511 pages, final build. The difference between default and `--compat` is +0.045 (95% interval 0.030 to 0.061); default is better on 140 pages and worse on 59. Before the new rules it was +0.018 (0.011 to 0.028).

This part has been scored for seven builds, all on 2026-12-28: one before the new rules, five while they were being written and this final one. The two tables published before this one showed 0.872 and 0.871. The split rule asks for fewer. Only totals were printed, and no rule was chosen or changed because of them, but a part looked at this often is weaker evidence than one scored once.

| Page type | Pages | `--compat` | default before | default | dom_smoothie | rs-trafilatura | defuddle |
|---|---:|---:|---:|---:|---:|---:|---:|
| all | 511 | 0.828 | 0.846 | 0.873 | 0.841 | 0.890 | 0.864 |
| article | 257 | 0.935 | 0.948 | 0.946 | 0.944 | 0.951 | 0.945 |
| documentation | 42 | 0.886 | 0.909 | 0.937 | 0.901 | 0.973 | 0.958 |
| service | 59 | 0.802 | 0.813 | 0.846 | 0.812 | 0.832 | 0.781 |
| forum | 51 | 0.707 | 0.737 | 0.822 | 0.709 | 0.836 | 0.803 |
| collection | 34 | 0.569 | 0.571 | 0.649 | 0.612 | 0.775 | 0.698 |
| listing | 40 | 0.633 | 0.640 | 0.715 | 0.644 | 0.748 | 0.652 |
| product | 28 | 0.632 | 0.705 | 0.757 | 0.665 | 0.777 | 0.773 |
| hosts not in dev | 345 | 0.848 | 0.864 | 0.896 | 0.857 | 0.904 | 0.876 |
| precision |  | 0.861 | 0.860 | 0.853 | 0.880 | 0.894 | 0.870 |
| recall |  | 0.856 | 0.883 | 0.932 | 0.858 | 0.926 | 0.906 |

Development, 1,497 pages. These scores are not evidence for unseen pages: the new rules were written from them.

| Page type | Pages | `--compat` | default before | default | dom_smoothie | rs-trafilatura | defuddle |
|---|---:|---:|---:|---:|---:|---:|---:|
| all | 1497 | 0.769 | 0.803 | 0.828 | 0.782 | 0.847 | 0.814 |
| article | 793 | 0.925 | 0.934 | 0.941 | 0.932 | 0.934 | 0.930 |
| documentation | 91 | 0.909 | 0.926 | 0.930 | 0.913 | 0.939 | 0.931 |
| service | 165 | 0.722 | 0.745 | 0.763 | 0.740 | 0.825 | 0.749 |
| forum | 113 | 0.478 | 0.705 | 0.731 | 0.486 | 0.760 | 0.652 |
| collection | 117 | 0.473 | 0.510 | 0.585 | 0.511 | 0.672 | 0.584 |
| listing | 99 | 0.521 | 0.529 | 0.640 | 0.535 | 0.669 | 0.571 |
| product | 119 | 0.464 | 0.519 | 0.578 | 0.493 | 0.635 | 0.616 |
| precision |  | 0.809 | 0.818 | 0.821 | 0.832 | 0.853 | 0.837 |
| recall |  | 0.805 | 0.852 | 0.894 | 0.804 | 0.896 | 0.854 |

rs-trafilatura leads on all pages together in both parts. On held-out pages default leads it on service pages (0.846 to 0.832) and is just behind it on articles (0.946 to 0.951). Default is ahead of Defuddle on all held-out pages together (0.873 to 0.864): it leads on service pages, forums and listings, the two are level on articles, and Defuddle leads on documentation, collections and products. Default has the highest recall of the five on held-out pages and the lowest precision: it keeps more of the page, clutter included.
