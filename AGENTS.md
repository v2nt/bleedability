# AGENTS.md — bleedability

Fast, zero-Node, zero-JSDOM Readability HTML-to-article extractor written in **Blood `v0.0.25`**.

See [README.md](README.md) for usage, benchmarks, parity metrics, and known gaps, and [CONTRIBUTING.md](CONTRIBUTING.md) for the test gate and mode rules.

## Key rules
- **Core is pure Blood (`caps: []`):** only `src/main.blood` may provide the real host (`provide { std.sys.Host }`) or call `std.os.args()`. File, stdio and clock calls live in `src/cmd.blood`, which declares them in `needs` (`std.sys.Fs`, `std.sys.Stdio`, `std.sys.Clock`) so tests can substitute them. Everything else is free of these effects and runs cleanly in tests and future WASM builds.
- **Reuse Blood's official packages:** `pkg/html` (`decode_entities_in`, `is_safe_url`, `escape_*`) and `pkg/walk` (optional for `--dir` batch mode). Do NOT hand-roll HTML entity tables.
- **No stack overflows & no HashDoS:** flat arena DOM (`Vec<Node>`, `NodeId = u32`), iterative explicit-stack traversals (never deep recursion on hostile HTML), and `std.SecureMap` for any map keyed by untrusted HTML names/classes/attrs.
- **Two modes:** `--compat` must reproduce Readability main `ab4027a` exactly. Every improvement beyond it is gated with `!d.tune.compat`, needs a test through full extraction, and gets its row in `docs/upstream-status.md`.
- **Two deliberate exceptions, both in `src/metadata.blood`:** the `<meta>` values use a plain `Map` because `property_key`/`name_matches` admit only keys built from fixed word lists, so a page cannot choose them (switch to `SecureMap` if that changes). `unescape` decodes the five XML named references and then numeric ones as two passes, to match Readability `_unescapeHtmlEntities`; it is not an entity table to extend.
- **Blood `v0.0.25` syntax:** `pub`/`priv`, `let x: u64 = 0` (no `let mut`), `loop (i: u64 = 0) { ... continue(i + 1) }`, `s.len()` (method), `.Some(x)`/`.None`, `fn f(x: T) -> U needs { S } fails { E }`, `//`/`///` comments only (no `/* */`), one statement per line, no trailing `;`. Read the Blood skill doc bundled with your installation (`share/blood/skill/SKILL.md`) for full idioms.
- **Inner loop:** `blood test` (fast incremental).
- **Finish gate (after final edit):** `blood check` + `blood lint --dead` + `blood build bleedability.main -o dist/bleedability.exe` + `node tests/oracle/compare.mjs --bin dist/bleedability.exe --fixtures tests/fixtures/test-pages --oracle tests/oracle/snapshots --min-f1 0.90 --min-median 0.95 --min-title 85 --exact-text` (runs with `--compat`; add `--mode default --min-f1 0.99` without `--exact-text` for the default mode) + `node tests/cli/cli.mjs --bin dist/bleedability.exe`.
- **Single-file ownership per parallel worker:** freeze `package.blood` and `src/types.blood` before fanning out. Never let two agents edit the same `.blood` file.
- **No fake parity numbers:** commit generated `tests/oracle/report.json` and document every weak/failing page honestly under **Known gaps** in `README.md`.
