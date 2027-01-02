# Packaging

How the npm package, the release files and the install scripts are made, and what has not been tested yet.

## WebAssembly module

```sh
node npm/scripts/build-wasm.mjs --test    # writes npm/dist/bleedability.wasm
```

This needs Blood 0.0.30 and clang with `wasm-ld`. `--opt` and `--lto` choose other settings.

`npm/wasm` is a small Blood package around the core. It is separate because an exported C function must be declared in the `ffi` list of its package, and the main package should not carry one. Blood does not accept a dependency on a parent folder, so the script copies both packages to `dist/wasm-stage` and builds there.

The module has one function, `bleedability_run`. It takes the command-line arguments, separated by NUL, and the page as bytes. It runs the normal command line on an in-memory file system and captured output, and returns the exit status. The output is therefore the same as that of the native program. `npm/core.js` copies the page in, calls the function and reads the result.

- **Traps:** a WebAssembly instance is unusable after a trap, so `core.js` drops it and makes a new one for the next call.
- **Memory:** WebAssembly memory never shrinks. An instance that has grown beyond 64 MiB is replaced after the call.

### Size and speed of the build settings

These earlier builds used clang 23 on Windows. Times are medians in Node 24 for a 12.5 KB and a 244 KB page.

| `--opt` | `--lto` | Bytes | gzip | Small page | Large page |
|---|---|---:|---:|---:|---:|
| z | full | 1,182,852 | 546,211 | 1.88 ms | 26.3 ms |
| z | thin | 1,234,288 | 555,542 | 1.98 ms | 28.0 ms |
| **s** | **full** | 1,351,792 | 607,039 | 1.66 ms | 23.1 ms |
| s | thin | 1,401,674 | 613,204 | 1.72 ms | 23.7 ms |
| 2 | full | 1,559,647 | 673,064 | 1.42 ms | 20.1 ms |
| 3 | full | 1,605,881 | 684,319 | 1.43 ms | 19.1 ms |

Blood refuses a release build for WebAssembly without LTO. The size also depends on the clang version: LLVM 20.1.8 on Windows gives 1,631,731 bytes.

### Compared with Readability in Node

`node npm/scripts/bench.mjs --linkedom tests/bench/node` on Windows 11 with Node 26.15.1, jsdom 31.3.0 and linkedom 0.18.15. The WASM build was 1,723,104 bytes (755,802 gzipped). Memory is the peak of the process.

| Page | Program | First page | Later pages | Memory |
|---|---|---:|---:|---:|
| 12.5 KB | bleedability | 38 ms | 0.90 ms | 70 MiB |
| | Readability, linkedom | 179 ms | 2.07 ms | 268 MiB |
| | Readability, jsdom | 803 ms | 8.24 ms | 774 MiB |
| 244 KB | bleedability | 88 ms | 15.83 ms | 76 MiB |
| | Readability, linkedom | 234 ms | 50.36 ms | 292 MiB |
| | Readability, jsdom | 977 ms | 112.48 ms | 411 MiB |
| All 130 pages, one pass | bleedability | | 675 ms | 158 MiB |
| | Readability, linkedom | | 2,031 ms | 375 MiB |
| | Readability, jsdom | | 9,403 ms | 1,452 MiB |

The time for the small page varies: earlier runs with Node 24 gave 1.5 and 3.0 ms for bleedability, and 2.5 and 3.1 ms for linkedom.

## Release

On a push of a `v*` tag, `release.yml` checks that the tag matches the version in `package.blood`, `npm/package.json`, `npm/wasm/package.blood`, `src/cmd.blood` (what `--version` prints) and a heading of `CHANGELOG.md`, then calls `ci.yml`. The Linux jobs install Clang 18 from the LLVM package repository for Ubuntu 22.04. Once the checks pass, the workflow creates the GitHub release with the following files.

- one archive each for `linux-x86_64`, `linux-arm64`, `macos-arm64` and `windows-x86_64`;
- the npm package, `install.sh` and `install.ps1`;
- `SHA256SUMS.txt`;
- `bleedability.rb` for Homebrew and `bleedability.json` for Scoop. `packaging/generate.mjs` takes their version and checksums from `SHA256SUMS.txt` and stops if an archive is missing or listed twice.

The workflow does not publish to npm, a tap or a bucket. The steps and texts for that are in [packaging/listings](../packaging/listings/README.md).

The `linux-arm64` program is built with `BLOOD_CPU=generic`, so that it does not need the Armv8.2 dot-product instructions.

**Intel Macs:** Blood 0.0.30 has no compiler release for them. It accepts the target `x86_64-apple-darwin`, but linking on Windows fails without Apple's SDK (`library not found for -lSystem`). Whether an Apple silicon Mac can link it has not been tried, so there is no Intel build.

## Install scripts

```sh
sh install.sh            # Linux and macOS, to ~/.local/bin
```

```powershell
.\install.ps1 -AddToPath   # Windows, to %LOCALAPPDATA%\Programs\bleedability
```

Both accept a version and download the archive and `SHA256SUMS.txt` from the GitHub release. They unpack the archive only if its checksum matches, and leave an installed copy alone if anything fails. The checksums come from the same place as the archive, so they show damaged downloads but do not protect against a changed release.

`node --test packaging/test/packaging.test.mjs` serves a made-up release over HTTP and tests the script for the current system, including changed and cut-off archives. Set `BLEEDABILITY_BIN` to test with a real program instead of a stand-in.

## Not tested yet

- The full workflows have yet to run on GitHub. Local tests covered staged archives, checksums and installation of the real binary on Windows x64 and Ubuntu 22.04 x64.
- The Homebrew formula and the Scoop manifest were tried with local archives, not with the real download addresses. On macOS arm64 the formula passed `brew audit --strict` and `brew style`, and a copy pointing at the local archive installed and passed `brew test`. On Windows x64 the manifest installed, ran and uninstalled in a separate copy of Scoop. The Linux parts of the formula have not been run.
- `install.ps1` ran in Windows PowerShell 5.1, not in PowerShell 7. `install.sh` ran on Ubuntu 22.04 and on macOS arm64.
- The npm package was tested in Node 24 and 26 on Windows, Node 20 and 22 on Linux, and briefly in headless Microsoft Edge. In Node 26 on macOS arm64 its tests passed with the WASM file built on Windows. The entries for Bun (1.5.0) and Cloudflare Workers (the local `workerd` runtime through Miniflare 4, not a deployed Worker) gave the same results as Node on all 130 test pages, in both modes.
