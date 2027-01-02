# Benchmark results

- Date: 2027-01-02
- OS: Windows_NT 10.0.26300 x64
- CPU: 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz, 32 GiB RAM
- Versions: bleedability 0.2.0, node v26.15.1
- Binary size: 2593280 bytes
- Work: both sides read the same files with the same base URL and emit plain text only.
- "First run" is the first invocation in this session (OS file cache not flushed); the other columns are later runs. "Warm in-process" reuses a loaded, JIT-warmed Node process.

## One page, fresh process each run (wikipedia, 244186 bytes)

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 93.81 | 30 | 14.76 | 15.48 | 15.98 | 16.82 |
| node | 943.27 | 30 | 911.60 | 934.43 | 954.17 | 955.93 |

## Small articles

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| 756 bytes, bleedability, fresh process | 10.48 | 30 | 6.17 | 6.47 | 6.87 | 6.93 |
| 756 bytes, node, fresh process | 755.36 | 30 | 726.82 | 752.10 | 771.76 | 782.04 |
| 756 bytes, node, warm in-process | - | 150 | 2.77 | 2.98 | 9.69 | 11.98 |
| 15360 bytes, bleedability, fresh process | 8.00 | 30 | 6.27 | 6.67 | 7.03 | 7.33 |
| 15360 bytes, node, fresh process | 767.62 | 30 | 742.35 | 756.58 | 782.43 | 790.89 |
| 15360 bytes, node, warm in-process | - | 150 | 5.42 | 6.01 | 9.26 | 11.12 |
| 756 bytes, bleedability, warm --stream | - | 150 | 0.05 | 0.06 | 0.10 | 0.16 |
| 15360 bytes, bleedability, warm --stream | - | 150 | 0.26 | 0.28 | 0.37 | 0.50 |

## Batch of 130 pages, one process

| Case | First run ms | Runs | Min ms | Median ms | p95 ms | Max ms |
|:---|---:|---:|---:|---:|---:|---:|
| bleedability | 10335.15 | 5 | 249.97 | 251.76 | 261.91 | 261.91 |
| node | 9187.64 | 5 | 9129.00 | 10073.62 | 12139.58 | 12139.58 |

## Peak resident memory

| Case | bleedability KiB | node KiB |
|:---|---:|---:|
| One page (wikipedia) | 8068 | 148924 |
| Batch of 130 pages | 27784 | 1462032 |
