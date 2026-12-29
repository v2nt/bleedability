# Benchmark results

- Date: 2026-12-29
- OS: Windows_NT 10.0.26300 x64
- CPU: 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz, 32 GiB RAM
- Versions: bleedability 0.1.0, node v26.15.1
- Binary size: 2347008 bytes
- Work: both sides read the same files with the same base URL and emit plain text only.
- "First run" is the first invocation in this session (OS file cache not flushed); the other columns are later runs. "Warm in-process" reuses a loaded, JIT-warmed Node process.

## One page, fresh process each run (wikipedia, 244186 bytes)

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 95.17 | 30 | 17.81 | 18.72 | 19.96 | 21.20 |
| node | 783.08 | 30 | 769.42 | 805.38 | 860.18 | 870.78 |

## Small articles

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| 756 bytes, bleedability, fresh process | 10.37 | 30 | 6.60 | 6.84 | 7.52 | 7.78 |
| 756 bytes, node, fresh process | 553.87 | 30 | 534.09 | 548.55 | 600.69 | 602.21 |
| 756 bytes, node, warm in-process | - | 150 | 2.30 | 2.60 | 7.40 | 10.08 |
| 15360 bytes, bleedability, fresh process | 9.05 | 30 | 6.92 | 7.22 | 7.71 | 7.88 |
| 15360 bytes, node, fresh process | 564.54 | 30 | 541.36 | 556.90 | 579.25 | 591.12 |
| 15360 bytes, node, warm in-process | - | 150 | 6.09 | 6.64 | 8.81 | 10.51 |
| 756 bytes, bleedability, warm --stream | - | 150 | 0.06 | 0.07 | 0.11 | 0.15 |
| 15360 bytes, bleedability, warm --stream | - | 150 | 0.35 | 0.37 | 0.42 | 0.51 |

## Batch of 130 pages, one process

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 11780.55 | 5 | 305.93 | 306.96 | 312.34 | 312.34 |
| node | 10064.70 | 5 | 10942.21 | 11306.65 | 11878.05 | 11878.05 |

## Peak resident memory

| Case | bleedability KiB | node KiB |
|:---|---:|---:|
| One page (wikipedia) | 7656 | 155552 |
| Batch of 130 pages | 28572 | 1285684 |
