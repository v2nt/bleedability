# Benchmark results

- Date: 2026-12-29
- OS: Windows_NT 10.0.26300 x64
- CPU: 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz, 32 GiB RAM
- Versions: bleedability 0.1.0, node v26.15.1
- Binary size: 2427392 bytes
- Work: both sides read the same files with the same base URL and emit plain text only.
- "First run" is the first invocation in this session (OS file cache not flushed); the other columns are later runs. "Warm in-process" reuses a loaded, JIT-warmed Node process.

## One page, fresh process each run (wikipedia, 244186 bytes)

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 82.16 | 30 | 16.54 | 17.14 | 18.06 | 18.08 |
| node | 761.20 | 30 | 722.12 | 734.72 | 754.96 | 771.61 |

## Small articles

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| 756 bytes, bleedability, fresh process | 9.97 | 30 | 5.91 | 6.13 | 6.43 | 6.44 |
| 756 bytes, node, fresh process | 514.18 | 30 | 488.02 | 499.32 | 504.65 | 514.76 |
| 756 bytes, node, warm in-process | - | 150 | 2.24 | 2.34 | 6.97 | 7.61 |
| 15360 bytes, bleedability, fresh process | 7.83 | 30 | 6.33 | 6.54 | 6.83 | 6.90 |
| 15360 bytes, node, fresh process | 527.15 | 30 | 503.18 | 517.52 | 527.22 | 528.38 |
| 15360 bytes, node, warm in-process | - | 150 | 6.02 | 6.40 | 8.66 | 9.20 |
| 756 bytes, bleedability, warm --stream | - | 150 | 0.06 | 0.07 | 0.11 | 0.61 |
| 15360 bytes, bleedability, warm --stream | - | 150 | 0.34 | 0.37 | 0.41 | 0.89 |

## Batch of 130 pages, one process

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 10142.55 | 5 | 260.03 | 264.10 | 270.94 | 270.94 |
| node | 9569.06 | 5 | 9585.43 | 9623.80 | 9725.15 | 9725.15 |

## Peak resident memory

| Case | bleedability KiB | node KiB |
|:---|---:|---:|
| One page (wikipedia) | 7616 | 155696 |
| Batch of 130 pages | 27184 | 1297428 |
