# Accuracy on pages marked by people

Scores bleedability and four other extractors on [WCXB](https://github.com/Murrough-Foley/web-content-extraction-benchmark) (Murrough Foley, CC-BY-4.0): 2,008 pages of seven types with the main text marked. The pages belong to their publishers, so they are downloaded and never committed.

```sh
npm ci --prefix tests/accuracy
cargo build --release --manifest-path tests/accuracy/extractors/Cargo.toml --target-dir dist/acc-target
node tests/accuracy/fetch.mjs            # pinned commit, SHA-256 checked, about 465 MB in dist/wcxb
node tests/accuracy/score.mjs --bin dist/bleedability.exe
```

Scores are kept in `dist/wcxb`, so only a changed binary is run again. The first run takes about four minutes, nearly all of it Defuddle; `--engines compat,default` takes about 15 seconds.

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
