# Benchmark results

- Date: 2026-12-28
- OS: Windows_NT 10.0.26300 x64
- CPU: 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz, 32 GiB RAM
- Versions: bleedability 0.1.0, node v24.20.0
- Binary size: 1833984 bytes
- Work: both sides read the same files with the same base URL and emit plain text only.
- "First run" is the first invocation in this session (OS file cache not flushed); the other columns are later runs. "Warm in-process" reuses a loaded, JIT-warmed Node process.

## One page, fresh process each run (wikipedia, 244186 bytes)

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 86.25 | 15 | 18.14 | 18.95 | 23.80 | 23.80 |
| node | 913.83 | 15 | 864.71 | 1139.00 | 2599.73 | 2599.73 |

## Small articles

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| 756 bytes, bleedability, fresh process | 12.19 | 15 | 8.56 | 9.24 | 12.22 | 12.22 |
| 756 bytes, node, fresh process | 740.76 | 15 | 656.39 | 698.33 | 787.35 | 787.35 |
| 756 bytes, node, warm in-process | - | 75 | 2.86 | 3.26 | 6.12 | 15.56 |
| 15360 bytes, bleedability, fresh process | 11.24 | 15 | 7.45 | 8.18 | 9.08 | 9.08 |
| 15360 bytes, node, fresh process | 676.01 | 15 | 661.17 | 775.02 | 891.42 | 891.42 |
| 15360 bytes, node, warm in-process | - | 75 | 7.14 | 8.24 | 13.19 | 19.08 |
| 756 bytes, bleedability, warm --stream | - | 75 | 0.09 | 0.13 | 0.22 | 0.35 |
| 15360 bytes, bleedability, warm --stream | - | 75 | 0.60 | 0.73 | 1.00 | 1.21 |

## Batch of 130 pages, one process

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 12174.29 | 5 | 740.23 | 780.88 | 812.60 | 812.60 |
| node | 11502.83 | 5 | 10721.15 | 11281.84 | 11955.10 | 11955.10 |

## Peak resident memory

| Case | bleedability KiB | node KiB |
|:---|---:|---:|
| One page (wikipedia) | 7600 | 156392 |
| Batch of 130 pages | 17504 | 1250512 |
