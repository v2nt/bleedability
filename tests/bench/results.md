# Benchmark results

- Date: 2026-12-28
- OS: Windows_NT 10.0.26300 x64
- CPU: 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz, 32 GiB RAM
- Versions: bleedability 0.1.0, node v24.20.0
- Binary size: 970752 bytes
- Work: both sides read the same files with the same base URL and emit plain text only.
- "First run" is the first invocation in this session (OS file cache not flushed); the other columns are later runs. "Warm in-process" reuses a loaded, JIT-warmed Node process.

## One page, fresh process each run (wikipedia, 244186 bytes)

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 106.81 | 30 | 17.01 | 18.92 | 27.07 | 27.23 |
| node | 1149.99 | 30 | 1037.38 | 1053.06 | 1095.97 | 1184.57 |

## Small articles

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| 756 bytes, bleedability, fresh process | 11.91 | 30 | 8.14 | 8.94 | 19.41 | 20.93 |
| 756 bytes, node, fresh process | 720.58 | 30 | 691.91 | 708.90 | 752.29 | 771.66 |
| 756 bytes, node, warm in-process | - | 150 | 3.30 | 3.88 | 6.17 | 18.55 |
| 15360 bytes, bleedability, fresh process | 9.16 | 30 | 8.67 | 9.36 | 16.98 | 22.69 |
| 15360 bytes, node, fresh process | 724.76 | 30 | 696.36 | 712.82 | 780.56 | 791.39 |
| 15360 bytes, node, warm in-process | - | 150 | 8.24 | 9.18 | 15.20 | 21.30 |

## Batch of 130 pages, one process

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 15455.63 | 5 | 846.07 | 885.66 | 1061.79 | 1061.79 |
| node | 14180.49 | 5 | 12306.73 | 13228.27 | 13289.17 | 13289.17 |

## Peak resident memory

| Case | bleedability KiB | node KiB |
|:---|---:|---:|
| One page (wikipedia) | 7664 | 162836 |
| Batch of 130 pages | 16500 | 1355604 |
