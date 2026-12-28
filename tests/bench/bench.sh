#!/usr/bin/env bash
# Benchmarks bleedability against the Node oracle. Needs hyperfine, node and `npm ci` in tests/oracle.
# Usage: tests/bench/bench.sh [path/to/bleedability] [fixture-name]
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
bin="${1:-$root/dist/bleedability}"
[ -x "$bin" ] || bin="$bin.exe"
[ -x "$bin" ] || { echo "binary not found: $bin" >&2; exit 1; }
bin="$(cd "$(dirname "$bin")" && pwd)/$(basename "$bin")"
page="${2:-wikipedia}"
command -v hyperfine >/dev/null || { echo "hyperfine is not on PATH" >&2; exit 1; }
work="$(mktemp -d "${TMPDIR:-/tmp}/bleedability-bench.XXXXXX")"
trap 'rm -rf "$work"' EXIT
# Relative paths keep the commands valid for native Windows tools under Git Bash.
mkdir "$work/corpus"
for d in "$root"/tests/fixtures/test-pages/*/; do
  cp "$d/source.html" "$work/corpus/$(basename "$d").html"
done
cp -r "$root/tests/fixtures/test-pages" "$work/pages"
cp "$bin" "$work/bleedability-bench.exe"
cp "$root/tests/fixtures/test-pages/$page/source.html" "$work/page.html"
oracle="$root/tests/oracle/oracle.mjs"
command -v cygpath >/dev/null && oracle="$(cygpath -m "$oracle")"
results="$root/tests/bench/results.md"
cd "$work"
hyperfine --warmup 3 --export-markdown single.md \
  -n bleedability "./bleedability-bench.exe page.html --format json" \
  -n node-readability "node \"$oracle\" page.html"
hyperfine --warmup 1 --runs 5 --export-markdown corpus.md \
  -n bleedability "./bleedability-bench.exe --dir corpus --out out-blood --format json" \
  -n node-readability "node \"$oracle\" --dir pages --out out-node"

# Peak RSS in KiB of one run.
peak() {
  case "$(uname -s)" in
    Linux) /usr/bin/time -f '%M' -o rss "$@" >/dev/null && cat rss ;;
    Darwin) /usr/bin/time -l "$@" 2>&1 >/dev/null | awk '/maximum resident/ { print int($1 / 1024) }' ;;
    *) echo "n/a" ;;
  esac
}
cpu="$(sed -n 's/^model name[^:]*: //p' /proc/cpuinfo 2>/dev/null | head -n 1)"
[ -n "$cpu" ] || cpu="$(sysctl -n machdep.cpu.brand_string 2>/dev/null || echo unknown)"
{
  echo "# Benchmark results"
  echo
  echo "- Date: $(date -u +%Y-%m-%d)"
  echo "- OS: $(uname -srm)"
  echo "- CPU: $cpu"
  echo "- Versions: $(./bleedability-bench.exe --version), node $(node --version), $(hyperfine --version)"
  echo "- Binary size: $(wc -c < bleedability-bench.exe | tr -d ' ') bytes"
  echo "- Peak RSS, single page ($page): bleedability $(peak ./bleedability-bench.exe page.html --format json) (KiB), node $(peak node "$oracle" page.html) (KiB)"
  echo
  echo "## Single page"
  echo
  cat single.md
  echo
  echo "## Corpus ($(ls corpus | wc -l | tr -d ' ') pages)"
  echo
  cat corpus.md
} > "$results"
echo "wrote $results"
