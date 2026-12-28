# Benchmark results

- Date: 2026-12-28
- OS: Windows_NT 10.0.26300 x64
- CPU: 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz, 32 GiB RAM
- Versions: bleedability 0.1.0, node v24.20.0
- Binary size: 2314752 bytes
- Work: both sides read the same files with the same base URL and emit plain text only.
- "First run" is the first invocation in this session (OS file cache not flushed); the other columns are later runs. "Warm in-process" reuses a loaded, JIT-warmed Node process.

## One page, fresh process each run (wikipedia, 244186 bytes)

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 96.90 | 30 | 18.53 | 18.93 | 20.17 | 20.35 |
| node | 894.12 | 30 | 846.71 | 904.54 | 1106.13 | 1139.26 |

## Small articles

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| 756 bytes, bleedability, fresh process | 10.43 | 30 | 7.50 | 7.92 | 8.54 | 9.15 |
| 756 bytes, node, fresh process | 620.35 | 30 | 571.06 | 604.37 | 686.82 | 782.49 |
| 756 bytes, node, warm in-process | - | 150 | 2.81 | 3.40 | 4.66 | 15.83 |
| 15360 bytes, bleedability, fresh process | 8.75 | 30 | 6.93 | 7.85 | 9.52 | 9.89 |
| 15360 bytes, node, fresh process | 616.94 | 30 | 572.63 | 586.48 | 601.75 | 616.18 |
| 15360 bytes, node, warm in-process | - | 150 | 6.73 | 6.92 | 11.04 | 11.71 |
| 756 bytes, bleedability, warm --stream | - | 150 | 0.07 | 0.08 | 0.13 | 0.22 |
| 15360 bytes, bleedability, warm --stream | - | 150 | 0.37 | 0.42 | 0.47 | 0.50 |

## Batch of 130 pages, one process

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 10976.98 | 5 | 298.22 | 299.34 | 309.95 | 309.95 |
| node | 10312.54 | 5 | 10326.66 | 10382.27 | 10615.59 | 10615.59 |

## Peak resident memory

| Case | bleedability KiB | node KiB |
|:---|---:|---:|
| One page (wikipedia) | 7592 | 156364 |
| Batch of 130 pages | 29704 | 1342772 |
