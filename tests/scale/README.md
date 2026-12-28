# Scale test

Runs the binary over thousands of real pages from Common Crawl and checks every answer. The pages are not in the repository. They are untrusted data: keep them away from the scripts, and do not open them in a browser.

```sh
npm ci --prefix tests/oracle && npm ci --prefix tests/markdown && npm ci --prefix tests/scale
py -I tests/scale/corpus.py fetch --out CORPUS --crawl CC-MAIN-2026-51 --seed 20261228 --ranges 330 --pages 10000
node tests/scale/selftest.mjs --bin dist/bleedability.exe     # the checks themselves
node tests/scale/run.mjs --corpus CORPUS --bin dist/bleedability.exe --out CORPUS/runs/NAME
node tests/scale/report.mjs --out CORPUS/runs/NAME            # groups, largest first
node tests/scale/report.mjs --out CORPUS/runs/NAME --sig md:  # samples of the groups named md:…
node tests/scale/report.mjs --out CORPUS/runs/NEW --before CORPUS/runs/OLD  # what changed between two builds
node tests/scale/shrink.mjs --bin BIN --corpus CORPUS --id N   # smallest page that still differs from Readability or crashes
```

Outside Windows, use `python3`, and start the runner with `nice -n 19`.

- **Pages:** `corpus.py` reads one 5 MB range from each of `--ranges` WARC files, two requests at a time, and picks pages spread over size, language and charset. It stops at 2.9 GB (`--max-bytes`). `restore --manifest FILE` fetches the same pages again and checks their hashes. Common Crawl cuts bodies at 5 MiB, so the class above 5 MB holds almost only cut pages.
- **Malicious pages:** a sample of the open web contains malicious pages (redirectors, coin miners, fake updates), so expect antivirus alerts. Nothing here runs page scripts. After a download, `corpus.py` has Microsoft Defender scan the folder. It then deletes every page in Defender's record, with its raw range and its copies and result lines in `CORPUS/runs/`, and marks it `excluded` in the manifest with the name of the threat. Only then can the runner read the pages. A page that Defender blocks later is not a failure either: the runner stops with exit code 3. Run `corpus.py scan --out CORPUS`, then the same runner command again; it resumes. Do not add an antivirus exclusion, restore a flagged page or fetch it again. Outside Windows, scan the folder yourself.
- **More pages:** 10,000 pages took 330 ranges (1.65 GB). For 100,000, raise `--ranges`, `--pages` and `--max-bytes` together. The runner reads the manifest line by line and needs no change.
- **Runner:** `--workers 3` threads each keep one child process, so at most four processes run. Each batch of 40 pages goes through one `--stream` process per set of flags. A crash or a page over `--timeout` (20 s) restarts the process, and the page, its URL and its WARC offset are saved in `failures/`. Start the same command again to continue: a result is kept only if the page's bytes and its manifest row are unchanged, otherwise the page runs again. Another binary or other settings (`--limit` and `--only` included) need a new `--out`.
- **Checks:** those of the test plan that work on any page: JSON, Markdown with two parsers, unsafe HTML, `--outline`, `--max-chars`, `--no-links`, `--metadata-only`, stream against single file, a second run in reverse order, and default mode against `--compat`. `--oracle N` pages are also compared with Readability on jsdom, which runs no scripts and loads nothing.
- **Reading the result:** the first line counts the pages that were not run: removed by the virus scanner (only those with a threat name in the manifest), missing files, and unreadable ones. `guard:` and `suspect:` groups are pages to look at, not failures. `harness:` is a fault of the runner.
- **Reproductions:** `repro/` holds small pages written by hand, one for each confirmed bug, with the command in the first line.

The speeds of this runner are not benchmarks: it runs at the lowest priority.
