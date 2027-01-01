#!/usr/bin/env bash
# Usage: scripts/gate.sh BIN [quick|full]   (run from the repo root)
# Blood steps share one store and run in order. Suites that only read the built
# binary run together. The hostile suite has time limits, so it runs alone.
# Set BLEEDABILITY_GATE_LOCK to a directory path to let several worktrees on one
# machine take turns, so that they do not slow each other's timing checks.
bin=${1:?usage: gate.sh BIN [quick|full]}
mode=${2:-full}
out=dist/gate
lock=${BLEEDABILITY_GATE_LOCK:-}
if [ -n "$lock" ]; then
  echo "taking the gate lock $lock"
  until mkdir "$lock" 2>/dev/null; do
    sleep 1
  done
  echo "$PWD pid $$" >"$lock/owner"
  trap 'rm -f "$lock/owner"; rmdir "$lock"' EXIT
fi
mkdir -p "$out"
rm -f "$out"/*.log "$out"/*.rc "$out"/mutate-*.json
start=$(date +%s)
fail=0
step() {
  local n=$1 s rc
  shift
  s=$(date +%s)
  "$@" >"$out/$n.log" 2>&1
  rc=$?
  echo "$rc" >"$out/$n.rc"
  echo "$n exit=$rc $(($(date +%s) - s))s | $(tail -n 1 "$out/$n.log" | cut -c1-160)"
  return $rc
}
step check blood check || fail=1
step lint blood lint --dead || fail=1
step test blood test || fail=1
step build blood build bleedability.main --lto full -o "$bin" || { echo "GATE FAIL (build)"; exit 1; }
step hostile node tests/hostile/hostile.mjs --bin "$bin"
cmp=(node tests/oracle/compare.mjs --bin "$bin" --fixtures tests/fixtures/test-pages --oracle tests/oracle/snapshots)
step compat "${cmp[@]}" --min-f1 0.90 --min-median 0.95 --min-title 85 --exact-text &
step default "${cmp[@]}" --mode default --min-f1 0.99 --min-median 0.99 --min-title 95 &
step cli node tests/cli/cli.mjs --bin "$bin" &
step charsets node tests/cli/charsets.mjs "$bin" &
step comments node tests/comments/kept.mjs --bin "$bin" &
if [ "$mode" = full ]; then
  step fuzz blood test bleedability.extract_tests --fuzz 30s &
  step roundtrip node tests/markdown/roundtrip.mjs --bin "$bin" --min-text-f1 0.99 &
  # 8 parts with at least 40 changed inputs each: the same total as 4 parts with 80.
  for i in 0 1 2 3 4 5 6 7; do
    step "mutate$i" node tests/oracle/mutate.mjs --bin "$bin" --fixtures tests/fixtures/test-pages --rounds 3 --shard "$i/8" --min-exact 95 --min-changed 40 --out "$out/mutate-$i.json" &
  done
fi
wait
for f in "$out"/*.rc; do
  [ "$(cat "$f")" = 0 ] || { fail=1; echo "FAILED: $(basename "$f" .rc)"; }
done
echo "GATE $([ $fail = 0 ] && echo PASS || echo FAIL) in $(($(date +%s) - start))s on $(uname -sm)"
exit $fail
