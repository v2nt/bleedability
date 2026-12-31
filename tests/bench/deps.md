# Timings with the old and new reference dependencies

Issue [#9](https://github.com/v2nt/bleedability/issues/9) asked whether the dependency refresh in #8 made the JavaScript reference tools slower. `node tests/bench/deps.mjs --bin dist/bleedability --runs 9` installs `tests/bench/node` as locked at `de1caff`, before #8, and at `b73c268`, after it, in new folders. It then times both sets in turn on one machine. [deps.mjs](deps.mjs) describes the method.

Only two things changed between the locks:

- **jsdom:** 26.1.0 became 31.3.0. Its dependency tree changed with it: parse5 7.3.0 became 8.1.1, whatwg-url 14 became 17, and undici 8.14.1 was added.
- **htmlparser2:** this is linkedom's HTML parser. It moved from 10.1.0 to 11.0.0 through the override.

linkedom (0.18.15), Defuddle (0.19.13) and Readability (`ab4027a`) are the same in both locks. Issue #9 says linkedom 0.18.12 became 0.18.15, but the lock at `de1caff` already had 0.18.15.

## Results on Linux

Node v22.24.0 on Linux 6.18.44-fc-v5796 x64, Intel(R) Xeon(R) Processor @ 2.10GHz, 4 logical CPUs, 16 GiB RAM.
Before: de1caff (de1caff), jsdom 26.1.0, parse5 7.3.0, linkedom 0.18.15, htmlparser2 10.1.0, defuddle 0.19.13.
After: HEAD (b73c268), jsdom 31.3.0, parse5 8.1.1, linkedom 0.18.15, htmlparser2 11.0.0, defuddle 0.19.13.
9 runs of each after one warm-up round, every run a new process. Times are wall-clock ms, median (min–max).

| Workload | Before | After | Change | 95% interval | Warm-up before / after |
|---|---:|---:|---:|---:|---:|
| Readability + jsdom, fresh 244 KB page, text | 780 (761–804) | 812 (775–856) | +4.1% | +0.7% to +7.8% | 781 / 780 |
| Readability + jsdom, 130 pages in one HTML stream | 15829 (15607–16385) | 14716 (14317–15545) | -7.0% | -10.3% to -5.4% | 15506 / 14680 |
| Readability + linkedom, same stream | 3060 (2929–3290) | 3080 (2918–3335) | +0.6% | -2.4% to +5.7% | 3138 / 3134 |
| Defuddle + linkedom, same stream | 12947 (12550–13676) | 13082 (12297–13474) | +1.0% | -2.9% to +4.1% | 12982 / 13176 |
| Readability + jsdom, 130 pages, phases | 15933 (15097–16821) | 13850 (13546–14305) | -13.1% | -14.6% to -9.9% | 16387 / 14655 |
| Readability + linkedom, 130 pages, phases | 3103 (3031–3167) | 3006 (2918–3114) | -3.1% | -5.5% to -0.6% | 3085 / 2989 |
| bleedability, same stream (control) | 414 (380–422) | | | | 395 |

Phases inside the process, median ms; peak memory is the median of the process maximum.

| Workload | Set | Import | Parse | Extract | Serialize | Peak MiB |
|---|---|---:|---:|---:|---:|---:|
| Readability + jsdom, fresh 244 KB page, text | before | 244 | 229 | 224 | 4 | 132 |
| Readability + jsdom, fresh 244 KB page, text | after | 355 | 191 | 208 | 3 | 144 |
| Readability + jsdom, 130 pages | before | 251 | 8751 | 6635 | 37 | 1269 |
| Readability + jsdom, 130 pages | after | 347 | 7304 | 5933 | 27 | 1432 |
| Readability + linkedom, 130 pages | before | 89 | 791 | 2047 | 26 | 315 |
| Readability + linkedom, 130 pages | after | 84 | 767 | 1989 | 30 | 204 |

Answers: pages / empty / failed / bytes of HTML written. They must not differ between runs of one set.

| Workload | Before | After |
|---|---|---|
| Readability + jsdom, fresh 244 KB page, text | 1 / 0 / 0 / 117225 | 1 / 0 / 0 / 117225 |
| Readability + jsdom, 130 pages in one HTML stream | 130 / 0 / 0 / 2825932 | 130 / 0 / 0 / 2826058 |
| Readability + linkedom, same stream | 130 / 0 / 0 / 2786402 | 130 / 0 / 0 / 2786402 |
| Defuddle + linkedom, same stream | 130 / 0 / 0 / 1958627 | 130 / 0 / 0 / 1958627 |
| Readability + jsdom, 130 pages, phases | 130 / 0 / 0 / 2792146 | 130 / 0 / 0 / 2792272 |
| Readability + linkedom, 130 pages, phases | 130 / 0 / 0 / 2752613 | 130 / 0 / 0 / 2752613 |
| bleedability, same stream (control) | 130 / 0 / 0 / 2971292 |  |

## What changed

- **Readability with jsdom, one fresh process for the 244 KB page:** 4.1% slower, between 0.7% and 7.8%. Loading jsdom takes about 110 ms longer: 244 ms before, 355 ms after. Parsing and extraction are faster, but not by enough to make up for it. About 80 ms of that is undici, which jsdom 31 loads at startup in `lib/api.js` even when the page loads nothing. whatwg-url 17 takes about 15 ms more. The Windows run in #9 grew by 274 ms, which suggests that loading modules costs more there. That still needs a run of this script on that PC.
- **Readability with jsdom, 130 pages in one stream:** 7% faster, between 5.4% and 10.3%. The phase run is 13% faster, mostly in parsing (8.75 s down to 7.30 s) and extraction (6.64 s down to 5.93 s). The peak memory of that process went from 1,269 MiB to 1,432 MiB. The stream slowdown on Windows in #9 (9,790 against 9,748 ms) was not one.
- **Readability with linkedom and Defuddle with linkedom:** no change beyond the noise. The intervals include zero (-2.4% to +5.7%, and -2.9% to +4.1%). htmlparser2 11 did not reproduce the 16% and 11% slowdowns seen on Windows. The native tools varied on that PC as well, so the cause there is most likely the machine, not the library.
- **Output:** linkedom and Defuddle write the same bytes with both sets. With jsdom, the article HTML is 126 bytes larger over the 130 pages, spread over five pages (`cnet-svg-classes`, `data-url-image`, `msn`, `toc-missing` and `wikipedia-3`). parse5 8 escapes `<` and `>` inside attribute values, as the HTML standard now asks. bleedability already escapes them, and the oracle comparison ignores that escaping. Nothing failed and nothing came back empty.
- **Control:** bleedability ran the same stream in a median of 414 ms (380 to 422 ms) in every round, so the machine stayed steady during the run.

A minimal example of the startup cost, for jsdom's maintainers, run in a folder with `jsdom@31.3.0` installed:

```sh
node -e "let t = performance.now(); require('undici'); console.log('undici', performance.now() - t)"
node -e "let t = performance.now(); require('jsdom'); console.log('jsdom', performance.now() - t)"
```

On this machine, medians of five runs, the first command prints about 80 ms and the second about 345 ms. With jsdom 26.1.0 (no undici) the second prints about 230 ms.
