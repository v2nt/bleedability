# Contributing

Everyone can report a broken page, improve the docs or send a fix. For a new feature, open an issue first so we can agree on scope before you spend time implementing it. Report [security concerns](SECURITY.md) privately.

## Review and vouches

Open a focused PR against `main`. Describe what changes, link any issue, and show the commands you ran and what remains unverified. A minimal HTML example and the output before and after are especially helpful. Resolve review threads before merging.

| Label | Meaning |
|---|---|
| `role:owner` | The repository owner opened this issue or PR. |
| `role:contributor` | Another account opened it. |
| `vouch:trusted` | The author is the owner or has an owner-reviewed vouch. |
| `vouch:unvouched` | The owner has yet to vouch for this author. First contributions are welcome. |

The owner reviews outside changes, including work from vouched contributors. A vouch recognizes a track record of careful contributions. It grants no write access, CI permissions or exemption from review. Labels describe the author of an issue or PR. They never authorize a merge or a release. See [maintainer instructions](docs/maintainers.md) to grant or revoke a vouch.

## Prerequisites

- [Blood](https://github.com/anomalyco/blood) `0.0.30` and `clang` / LLVM linker (on 64-bit ARM outside Windows, Clang 18 or Apple Clang 17 or newer). The gate builds from a profile, which needs the `llvm-profdata` of the same Clang (`llvm-18` on Debian and Ubuntu); `BLEEDABILITY_PGO=0` builds without one
- Node.js 22.22.2+ on the 22.x line, 24.15.0+ on 24.x, or 26+ for the test suites. The oracle and benchmarks use jsdom 31.

Install JS test dependencies once:

```sh
blood pkg fetch
npm ci --prefix tests/oracle
npm ci --prefix tests/markdown
```

The accuracy and comparison suites pin `htmlparser2` 11 under `linkedom` to pick up patched `domutils` 4. Remove both overrides when `linkedom` resolves a patched version on its own.

## Core invariants

Please keep these intact in every pull request:

1. **Keep the core pure (`caps: []`).** Only `src/main.blood` may provide the real host or call `std.os.args()`. File, stdio, and clock effects belong in `src/cmd.blood` behind `needs`.
2. **Preserve `--compat` parity.** `--compat` must continue to reproduce Mozilla Readability `ab4027a`. Any improvement beyond upstream must be gated with `!d.tune.compat`, covered by a test through full extraction, and recorded in `docs/upstream-status.md`.
3. **Avoid recursion and HashDoS.** Use the flat arena DOM (`Vec<Node>`, `NodeId = u32`) with iterative explicit-stack traversals, and `std.SecureMap` for maps keyed by untrusted HTML strings. (The two deliberate exceptions in `src/metadata.blood` are noted in `AGENTS.md`.)
4. **Reuse `pkg/html`.** Do not add hand-rolled HTML entity tables.
5. **Honest reporting.** Never adjust thresholds or snapshots to hide regressions. Document trade-offs plainly in the PR description and, when relevant, under **Known gaps** in `README.md`.

## Running checks

Fast inner loop:

```sh
blood test
```

Full gate before opening or updating a PR (replace `dist/bleedability` with `dist/bleedability.exe` on Windows):

```sh
bash scripts/gate.sh dist/bleedability full
node --test .github/trust/labels.test.mjs
node scripts/graphics.mjs --check
```

Use Git Bash on Windows. The [full gate](scripts/gate.sh) ends in `GATE PASS` after unit, fuzz, parity, mutation, CLI, character set, comment, hostile input and Markdown checks. Use `quick` during development to skip fuzz, mutation and Markdown. For chart or logo changes follow the [design guide](DESIGN.md).

## Reporting broken pages

If an article extracts poorly, open a **Broken page** issue with a minimal HTML snippet (avoid pasting large copyrighted pages whole) and the output of both default and `--compat` modes.

## Conventions

- One branch per pull request; keep changes focused.
- US spelling in docs and comments.
- Follow Blood `v0.0.30` style (`//` and `///` comments only, no trailing semicolons, one statement per line). See `AGENTS.md` for details.
