#!/usr/bin/env bash
# Usage: scripts/build.sh BIN   (run from the repo root)
# Builds the release program in two steps: one that counts what runs while it reads the test pages, and one
# laid out for what was counted. The output is the same as without it. BLEEDABILITY_PGO=0 builds in one step.
# Needs the llvm-profdata that belongs to the clang in use; set LLVM_PROFDATA when it is not found.
set -euo pipefail
bin=${1:?usage: build.sh BIN}
if [ "${BLEEDABILITY_PGO:-1}" = 0 ]; then
  exec blood build bleedability.main --lto full -o "$bin"
fi
merge=${LLVM_PROFDATA:-}
cc=${BLOOD_CC:-clang}
if [ -z "$merge" ]; then
  # clang-18 comes with llvm-profdata-18, and the one of Xcode is found through xcrun.
  for name in "$(dirname "$(command -v "$cc" || echo .)")/llvm-profdata" "llvm-profdata${cc#*clang}" "llvm-profdata" "/c/Program Files/LLVM/bin/llvm-profdata"; do
    if command -v "$name" >/dev/null; then merge=$name; break; fi
  done
  if [ "$(uname -s)" = Darwin ]; then merge=$(xcrun --find llvm-profdata); fi
fi
if [ -z "$merge" ]; then
  echo "llvm-profdata not found: install it, set LLVM_PROFDATA, or set BLEEDABILITY_PGO=0 for a slower program" >&2
  exit 1
fi
dir=dist/pgo
rm -rf "$dir"
mkdir -p "$dir"
exe=
case "$bin" in *.exe) exe=.exe ;; esac
blood build bleedability.main --lto full --pgo "generate=$dir" -o "$dir/count$exe"
node scripts/train.mjs "$dir/count$exe"
"$merge" merge -o "$dir/pages.profdata" "$dir"/*.profraw
blood build bleedability.main --lto full --pgo "use=$dir/pages.profdata" -o "$bin"
