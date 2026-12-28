# Benchmark results

- Date: 2026-12-28
- OS: Windows_NT 10.0.26300 x64
- CPU: 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz, 32 GiB RAM
- Versions: bleedability 0.1.0, node v24.20.0
- Binary size: 1213952 bytes
- Work: both sides read the same files with the same base URL and emit plain text only.
- "First run" is the first invocation in this session (OS file cache not flushed); the other columns are later runs. "Warm in-process" reuses a loaded, JIT-warmed Node process.

## One page, fresh process each run (wikipedia, 244186 bytes)

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 91.63 | 30 | 19.81 | 20.50 | 21.52 | 22.01 |
| node | 1064.00 | 30 | 847.98 | 873.68 | 927.21 | 934.60 |

## Small articles

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| 756 bytes, bleedability, fresh process | 10.60 | 30 | 6.66 | 6.95 | 7.55 | 7.58 |
| 756 bytes, node, fresh process | 626.99 | 30 | 590.14 | 623.81 | 741.26 | 893.49 |
| 756 bytes, node, warm in-process | - | 150 | 2.76 | 2.96 | 4.29 | 14.77 |
| 15360 bytes, bleedability, fresh process | 9.18 | 30 | 7.37 | 7.72 | 8.14 | 8.31 |
| 15360 bytes, node, fresh process | 630.67 | 30 | 601.85 | 615.90 | 659.92 | 681.98 |
| 15360 bytes, node, warm in-process | - | 150 | 6.76 | 7.09 | 11.24 | 12.15 |

## Batch of 130 pages, one process

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 11444.15 | 5 | 981.30 | 998.77 | 1048.54 | 1048.54 |
| node | 11059.89 | 5 | 10925.13 | 10997.35 | 11566.81 | 11566.81 |

## Peak resident memory

| Case | bleedability KiB | node KiB |
|:---|---:|---:|
| One page (wikipedia) | 7304 | 157140 |
| Batch of 130 pages | 16824 | 1342508 |
