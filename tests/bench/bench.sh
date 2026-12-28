#!/usr/bin/env bash
# Benchmarks bleedability against the Node oracle. Needs node and `npm ci` in tests/oracle.
# Usage: tests/bench/bench.sh [path/to/bleedability] [fixture-name] [bench.mjs options]
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
command -v cygpath >/dev/null && here="$(cygpath -m "$here")"
args=()
if [ $# -gt 0 ]; then args+=(--bin "$1"); shift; fi
if [ $# -gt 0 ]; then args+=(--page "$1"); shift; fi
exec node "$here/bench.mjs" ${args[@]+"${args[@]}"} "$@"
