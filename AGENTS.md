# AGENTS.md — bleedability

Fast, zero-Node, zero-JSDOM Readability HTML-to-article extractor written in **Blood `v0.0.25`**.

Read [PLAN.md](PLAN.md) first. It contains the exact architecture, parallel wave split, module contracts, oracle proof criteria, and release gates.

## Key rules
- **Core is pure Blood (`caps: []`):** only `src/main.blood` may use `std.sys.Fs`, `std.sys.Stdio`, or `std.os.args()`. Everything else runs cleanly in tests and future WASM builds.
- **Reuse Blood's official packages:** `pkg/html` (`decode_entities_in`, `is_safe_url`, `escape_*`) and `pkg/walk` (optional for `--dir` batch mode). Do NOT hand-roll HTML entity tables.
- **No stack overflows & no HashDoS:** flat arena DOM (`Vec<Node>`, `NodeId = u32`), iterative explicit-stack traversals (never deep recursion on hostile HTML), and `std.SecureMap` for any map keyed by untrusted HTML names/classes/attrs.
- **Blood `v0.0.25` syntax:** `pub`/`priv`, `let x: u64 = 0` (no `let mut`), `loop (i: u64 = 0) { ... continue(i + 1) }`, `s.len()` (method), `.Some(x)`/`.None`, `fn f(x: T) -> U needs { S } fails { E }`, `//`/`///` comments only (no `/* */`), one statement per line, no trailing `;`. Read `C:\Users\v2nt\AppData\Local\Programs\Blood\share\blood\skill\SKILL.md` for full idioms.
- **Inner loop:** `blood test` (fast incremental).
- **Finish gate (after final edit):** `blood check` + `blood lint --dead` + `blood build bleedability.main -o dist/bleedability.exe` + `node tests/oracle/compare.mjs --bin dist/bleedability.exe --fixtures tests/fixtures/test-pages --oracle tests/oracle/snapshots --min-f1 0.85`.
- **Single-file ownership per parallel worker:** freeze `package.blood` and `src/types.blood` before fanning out. Never let two agents edit the same `.blood` file.
- **No fake parity numbers:** commit generated `tests/oracle/report.json` and document every weak/failing page honestly under **Known gaps** in `README.md`.
