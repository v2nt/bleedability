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
| bleedability | 94.08 | 30 | 17.58 | 18.27 | 19.24 | 20.21 |
| node | 995.58 | 30 | 971.08 | 1009.07 | 1072.41 | 1106.36 |

## Small articles

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| 756 bytes, bleedability, fresh process | 10.54 | 30 | 6.80 | 7.38 | 7.68 | 8.53 |
| 756 bytes, node, fresh process | 827.03 | 30 | 802.06 | 831.28 | 862.29 | 877.80 |
| 756 bytes, node, warm in-process | - | 150 | 3.43 | 4.11 | 11.72 | 13.79 |
| 15360 bytes, bleedability, fresh process | 9.23 | 30 | 8.21 | 9.10 | 9.88 | 10.79 |
| 15360 bytes, node, fresh process | 874.69 | 30 | 807.31 | 854.22 | 912.29 | 913.43 |
| 15360 bytes, node, warm in-process | - | 150 | 6.59 | 7.34 | 11.70 | 16.12 |
| 756 bytes, bleedability, warm --stream | - | 150 | 0.07 | 0.08 | 0.13 | 3.36 |
| 15360 bytes, bleedability, warm --stream | - | 150 | 0.38 | 0.42 | 0.48 | 0.52 |

## Batch of 130 pages, one process

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 13354.83 | 5 | 294.30 | 298.34 | 299.40 | 299.40 |
| node | 10445.09 | 5 | 10152.97 | 10346.51 | 10381.88 | 10381.88 |

## Peak resident memory

| Case | bleedability KiB | node KiB |
|:---|---:|---:|
| One page (wikipedia) | 7684 | 148196 |
| Batch of 130 pages | 26988 | 1468224 |
