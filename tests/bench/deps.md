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

## Results on Windows

This is a second Windows PC, idle during the run, not the one in #9. "After" is `34acca4`, whose reference tools are the same as at `b73c268`.

Node v26.15.1 on Windows_NT 10.0.26300 x64, AMD Ryzen 5 3500 6-Core Processor, 6 logical CPUs, 16 GiB RAM.
Before: de1caff (de1caff), jsdom 26.1.0, parse5 7.3.0, linkedom 0.18.15, htmlparser2 10.1.0, defuddle 0.19.13.
After: HEAD (34acca4), jsdom 31.3.0, parse5 8.1.1, linkedom 0.18.15, htmlparser2 11.0.0, defuddle 0.19.13.
9 runs of each after one warm-up round, every run a new process. Times are wall-clock ms, median (min–max).

| Workload | Before | After | Change | 95% interval | Warm-up before / after |
|---|---:|---:|---:|---:|---:|
| Readability + jsdom, fresh 244 KB page, text | 910 (904–917) | 1095 (1089–1107) | +20.4% | +19.7% to +21.3% | 937 / 1142 |
| Readability + jsdom, 130 pages in one HTML stream | 12541 (12463–12598) | 11831 (11629–12255) | -5.7% | -6.8% to -4.7% | 12641 / 12000 |
| Readability + linkedom, same stream | 2908 (2874–2916) | 2900 (2846–2909) | -0.3% | -1.4% to +0.2% | 2922 / 2865 |
| Defuddle + linkedom, same stream | 13005 (12915–13071) | 12910 (12766–13139) | -0.7% | -1.0% to +0.3% | 12988 / 13299 |
| Readability + jsdom, 130 pages, phases | 12633 (12484–12784) | 11806 (11718–11909) | -6.5% | -7.5% to -5.9% | 12703 / 11808 |
| Readability + linkedom, 130 pages, phases | 2976 (2954–3019) | 2951 (2909–3114) | -0.8% | -1.8% to +1.0% | 2962 / 2948 |
| bleedability, same stream (control) | 396 (394–396) | | | | 401 |

Phases inside the process, median ms; peak memory is the median of the process maximum.

| Workload | Set | Import | Parse | Extract | Serialize | Peak MiB |
|---|---|---:|---:|---:|---:|---:|
| Readability + jsdom, fresh 244 KB page, text | before | 498 | 187 | 169 | 2 | 151 |
| Readability + jsdom, fresh 244 KB page, text | after | 733 | 148 | 159 | 2 | 149 |
| Readability + jsdom, 130 pages | before | 508 | 6465 | 5253 | 30 | 1241 |
| Readability + jsdom, 130 pages | after | 747 | 6136 | 4576 | 24 | 1428 |
| Readability + linkedom, 130 pages | before | 197 | 701 | 1786 | 26 | 256 |
| Readability + linkedom, 130 pages | after | 179 | 713 | 1808 | 27 | 255 |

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

- **Readability with jsdom, one fresh process for the 244 KB page:** 4.1% slower, between 0.7% and 7.8%. Loading jsdom takes about 110 ms longer: 244 ms before, 355 ms after. Parsing and extraction are faster, but not by enough to make up for it. About 80 ms of that is undici, which jsdom 31 loads at startup in `lib/api.js` even when the page loads nothing. whatwg-url 17 takes about 15 ms more. On Windows the same page is 20% slower (19.7% to 21.3%): loading jsdom takes 733 ms instead of 498 ms. So the slowdown of 274 ms seen in #9 is real, and it is the time to load the modules.
- **Readability with jsdom, 130 pages in one stream:** 7% faster, between 5.4% and 10.3%. The phase run is 13% faster, mostly in parsing (8.75 s down to 7.30 s) and extraction (6.64 s down to 5.93 s). The peak memory of that process went from 1,269 MiB to 1,432 MiB. On Windows the stream is 5.7% faster and the peak memory went from 1,241 MiB to 1,428 MiB. The stream slowdown in #9 (9,790 against 9,748 ms) was not one.
- **Readability with linkedom and Defuddle with linkedom:** no change beyond the noise. The intervals include zero (-2.4% to +5.7%, and -2.9% to +4.1%). On Windows they include zero as well, and are narrower (-1.4% to +0.2%, and -1.0% to +0.3%). So the 16% and 11% slowdowns in #9 did not come from htmlparser2 11. The native tools varied during that run, so the machine is the likely cause.
- **Output:** linkedom and Defuddle write the same bytes with both sets. With jsdom, the article HTML is 126 bytes larger over the 130 pages, spread over five pages (`cnet-svg-classes`, `data-url-image`, `msn`, `toc-missing` and `wikipedia-3`). parse5 8 escapes `<` and `>` inside attribute values, as the HTML standard now asks. bleedability already escapes them, and the oracle comparison ignores that escaping. Nothing failed and nothing came back empty.
- **Control:** bleedability ran the same stream in a median of 414 ms (380 to 422 ms) in every round, so the machine stayed steady during the run.

A minimal example of the startup cost, for jsdom's maintainers, run in a folder with `jsdom@31.3.0` installed:

```sh
node -e "let t = performance.now(); require('undici'); console.log('undici', performance.now() - t)"
node -e "let t = performance.now(); require('jsdom'); console.log('jsdom', performance.now() - t)"
```

On this machine, medians of five runs, the first command prints about 80 ms and the second about 345 ms. With jsdom 26.1.0 (no undici) the second prints about 230 ms.
