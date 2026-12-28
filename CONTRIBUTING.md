# Contributing

Thank you for helping improve bleedability.

## Prerequisites

- [Blood](https://github.com/anomalyco/blood) `0.0.25` and `clang` / LLVM linker
- Node.js 22+ (for the differential oracle, CLI, hostile-input, and Markdown round-trip suites)

Install JS test dependencies once:

```sh
npm ci --prefix tests/oracle
npm ci --prefix tests/markdown
```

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
```

## Reporting broken pages

If an article extracts poorly, open a **Broken page** issue with a minimal HTML snippet (avoid pasting large copyrighted pages whole) and the output of both default and `--compat` modes.

## Conventions

- One branch per pull request; keep changes focused.
- US spelling in docs and comments.
- Follow Blood `v0.0.25` style (`//` and `///` comments only, no trailing semicolons, one statement per line). See `AGENTS.md` for details.
