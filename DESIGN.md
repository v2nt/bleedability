# Design System

Visual and editorial rules for bleedability's brand assets, docs, and future UI/web surfaces. Grounded in Blood's built-in [`pkg/ui/tokens/theme.blood`](https://github.com/anomalyco/blood/blob/main/pkg/ui/tokens/theme.blood) palette and the Swiss print-bleed + terminal-diff directions.

## Voice & Copy

- **Understated and factual.** State what the binary does and link the proof. No hype adjectives, no decorative emoji, no unverified numbers.
- **US spelling** (`sanitize`, `normalized`, `license`, `behavior`, `color`).
- Cite exact figures from `tests/oracle/report.json`, `tests/oracle/mutation-report.json`, `tests/bench/results.md`, and `docs/upstream-status.md`.

## Mark (`docs/assets/`)

- **Sole mark — `b` with crimson drop counter (`M5`):** `logo-mark-light.svg` and `logo-mark-dark.svg` standalone; integrated directly as the leading lowercase `b` of `bleedability` in `logo-light.svg`, `logo-dark.svg`, and the `social-preview.png` spine (never duplicated beside the wordmark).
- No rounded app-icon boxes around the mark, and no alternate drop-only mark competing with Blood's own teardrop.

## Color Palette (`pkg/ui/tokens/theme.blood`)

Single neutral hue (`h: 255°`) stepped by `ΔL = 0.03`, plus one accent (Blood red, `h: 25°`).

| Role | Dark | Light | Use |
|---|---|---|---|
| Sunken | `#080b0f` | `#ffffff` | Code/diff panes |
| Base | `#0f1216` | `#f4f7fb` | Primary canvas |
| Raised | `#15191e` | `#ebeff4` | Pane headers, tracks |
| Selected / Rule | `#232930` | `#d4dbe5` | `1px` hairline dividers |
| Text | `#dee2e7` | `#1e2227` | Primary copy & headings |
| Quiet | `#9a9fa6` | `#4e5359` | Secondary copy & small labels |
| Faint | `#73787f` | `#73787f` | Rules/decorative only (~4.1:1 on `#0f1216`; avoid for small body text) |
| Accent | `#e8605b` | `#c52b30` | Active bars, ratios, `-` diff gutter |
| Spine / Mark Red | `#dc1f3a` | `#c52b30` | Brand mark, poster spine, top `3px` rule |
| Diff Add (`Ok`) | `#7ccd8e` | `#206b38` | `+` diff lines only |

## Typography & Geometry

- **Display wordmark:** `Bahnschrift` / condensed grotesque, bold, tight tracking (`-0.015em`).
- **Mono / data / indices:** `JetBrainsMono NF` / `Cascadia Mono` / system monospace, tabular numerals.
- **Radius:** `0px` across cards, panes, bars, and charts (`ui.tokens.RADIUS_NONE`).
- **Dividers:** `1px` hairline rules (`BORDER_HAIRLINE`) instead of nested boxes or drop shadows.

## Assets

- `docs/assets/social-preview.png` (`1280×640`): Swiss Print Bleed spine + distilled Terminal Diff, tuned for legibility down to ~360px mobile social feeds (large 3-line diff + 3 headline metrics).
- `docs/assets/bench-light.svg` / `bench-dark.svg`: proportional median bars scaled per row to Node + jsdom (100%), with the warm-Node caveat in the footer.

## Rules (What Not to Do)

- No purple/indigo gradients, neon glows, or floating background blobs.
- No rounded pill badges for ratios or tags (`43×`, `80×` sit naked in tabular mono).
- No cards-in-cards or equal 3-card icon grids.
- No fabricated metrics — re-measure before changing any number on a chart or banner.
