# Benchmark results

- Date: 2026-12-27
- OS: Microsoft Windows NT 10.0.26300.0
- CPU: 11th Gen Intel(R) Core(TM) i7-11800H @ 2.30GHz, 32 GiB RAM
- Versions: bleedability 0.1.0, node v24.20.0, hyperfine 2.0.0
- Binary size: 857600 bytes
- Peak RSS, single page (wikipedia): bleedability 7688 KiB, node 164688 KiB

## Single page

| Command | Mean Wall Time [ms] | Change | Factor |
|:---|---:|---:|:---|
| `bleedability` | 17.6 ± 0.6 |  |  |
| `node-readability` | 872.4 ± 7.8 | +4843.4% | (49.4x slower) |

## Corpus (130 pages)

| Command | Mean Wall Time [s] | Change | Factor |
|:---|---:|---:|:---|
| `bleedability` | 1.110 ± 0.032 |  |  |
| `node-readability` | 10.859 ± 0.030 | +878.1% | (9.8x slower) |
