# Benchmark results

- Date: 2026-12-28
- OS: Windows_NT 10.0.26300 x64
- CPU: 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz, 32 GiB RAM
- Versions: bleedability 0.1.0, node v24.20.0
- Binary size: 1137152 bytes
- Work: both sides read the same files with the same base URL and emit plain text only.
- "First run" is the first invocation in this session (OS file cache not flushed); the other columns are later runs. "Warm in-process" reuses a loaded, JIT-warmed Node process.

## One page, fresh process each run (wikipedia, 244186 bytes)

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 110.49 | 30 | 18.36 | 20.39 | 27.47 | 33.40 |
| node | 979.73 | 30 | 965.06 | 981.58 | 1060.92 | 1065.15 |

## Small articles

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| 756 bytes, bleedability, fresh process | 11.31 | 30 | 7.38 | 8.29 | 19.94 | 21.15 |
| 756 bytes, node, fresh process | 674.69 | 30 | 649.52 | 662.74 | 690.58 | 703.24 |
| 756 bytes, node, warm in-process | - | 150 | 3.06 | 3.35 | 4.56 | 16.00 |
| 15360 bytes, bleedability, fresh process | 13.68 | 30 | 8.27 | 8.97 | 23.90 | 24.04 |
| 15360 bytes, node, fresh process | 683.75 | 30 | 662.55 | 677.14 | 694.00 | 699.71 |
| 15360 bytes, node, warm in-process | - | 150 | 7.90 | 8.43 | 13.47 | 14.56 |

## Batch of 130 pages, one process

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 14096.66 | 5 | 944.15 | 959.18 | 971.86 | 971.86 |
| node | 12575.44 | 5 | 12246.82 | 12389.29 | 12491.80 | 12491.80 |

## Peak resident memory

| Case | bleedability KiB | node KiB |
|:---|---:|---:|
| One page (wikipedia) | 7308 | 165096 |
| Batch of 130 pages | 16404 | 1343656 |
