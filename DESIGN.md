# Visual identity

The wordmark starts with a lowercase **b** and a crimson drop. Use the [light](docs/assets/logo-light.svg) or [dark](docs/assets/logo-dark.svg) version on a matching background. All letters are paths, so rendering is independent of installed fonts. For a square crop use the standalone [light](docs/assets/logo-mark-light.svg) or [dark](docs/assets/logo-mark-dark.svg) mark. Never repeat the mark beside the wordmark.

## Color and type

| Role | Light | Dark |
|---|---|---|
| Surface | `#f4f7fb` | `#0f1216` |
| Text | `#1e2227` | `#dee2e7` |
| Secondary text | `#4e5359` | `#9a9fa6` |
| Measured value | `#c52b30` | `#e8605b` |
| Drop | `#c52b30` | `#dc1f3a` |
| Rule | `#d4dbe5` | `#232930` |
| Reference bar | `#73787f` | `#73787f` |

Use Bahnschrift for headings and Cascadia Mono for code and data, with square corners, thin rules and aligned numeric columns. Match [Blood’s theme](https://github.com/anomalyco/blood/blob/main/pkg/ui/tokens/theme.blood). Reserve green for the added line in a diff. Pair every bar with a text value. Use US spelling and “Written in Blood” for the language credit. Keep version numbers and binary sizes out of the wordmark.

## Generate the graphics

The [generator](scripts/graphics.mjs) reads [timings and memory](tests/bench/results.md), [single-stream comparison](tests/bench/compare.md) and the [compatibility report](tests/oracle/report.json). The README compares HTML output on a common linear scale. Highlight the default mode. In the plain-text guide each gray bar represents Readability with jsdom, with the red bar scaled to that row. Keep the first-run caveat nearby. Never imply that the Markdown example was the timed HTML run.

The poster combines the red spine and a terminal diff. Split the same outlined wordmark after “bleed” and keep one real HTML-to-Markdown example. Use the dark wordmark as the source for both the light version and poster.

```sh
npm install --prefix dist/art-tools --no-save @resvg/resvg-js@2.6.2
node scripts/graphics.mjs --png
node scripts/graphics.mjs --check
```

Only PNG export needs the renderer. Run it on a machine with Bahnschrift and Cascadia Mono installed. The check compares both themes of each SVG chart, the light wordmark and the editable social SVG with the reports. Inspect the [1280 × 640 PNG](docs/assets/social-preview.png) at full size and at phone width, then upload it under **Settings → General → Social preview**. GitHub does not update the share image when a file is committed.

Review [README copy and alternative text](README.md#benchmarks), [benchmark notes](docs/benchmarks.md) and the [changelog](CHANGELOG.md) whenever measurements change.
