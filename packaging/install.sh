#!/bin/sh
# Installs bleedability on Linux (x86_64, arm64) and macOS (Apple silicon).
#   sh install.sh [VERSION]          for example 0.2.0; the latest release without it
# BLEEDABILITY_INSTALL_DIR  where to put the program (default ~/.local/bin)
# BLEEDABILITY_BASE_URL     folder with the release files, for a mirror or a test
# The archive is unpacked only if its SHA-256 equals the one in the release's SHA256SUMS.txt.
set -eu

repo=https://github.com/v2nt/bleedability
dir=${BLEEDABILITY_INSTALL_DIR:-${HOME:?}/.local/bin}
tmp=
new=

fail() {
  echo "install.sh: $*" >&2
  exit 1
}

fetch() {
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL --retry 2 -o "$2" "$1"
  elif command -v wget >/dev/null 2>&1; then
    wget -qO "$2" "$1"
  else
    fail "curl or wget is needed"
  fi
}

sha256() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum <"$1" | cut -d ' ' -f 1
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 <"$1" | cut -d ' ' -f 1
  else
    fail "sha256sum or shasum is needed to check the download"
  fi
}

# In a function, so that a download of this script that breaks off runs nothing.
main() {
  version=${1:-}
  version=${version#v}
  case $(uname -s)-$(uname -m) in
    Linux-x86_64) host=linux-x86_64 ;;
    Linux-aarch64 | Linux-arm64) host=linux-arm64 ;;
    Darwin-arm64) host=macos-arm64 ;;
    Darwin-x86_64) fail "there is no build for Intel Macs; build from source, see $repo" ;;
    *) fail "there is no build for $(uname -s) on $(uname -m); build from source, see $repo" ;;
  esac
  if [ -n "${BLEEDABILITY_BASE_URL:-}" ]; then
    base=${BLEEDABILITY_BASE_URL%/}
  elif [ -n "$version" ]; then
    base=$repo/releases/download/v$version
  else
    base=$repo/releases/latest/download
  fi

  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"; [ -z "$new" ] || rm -f "$new"' EXIT
  trap 'exit 1' HUP INT TERM

  fetch "$base/SHA256SUMS.txt" "$tmp/sums" || fail "cannot download $base/SHA256SUMS.txt"
  # Exactly one line may name an archive for this system.
  line=$(tr -d '\r' <"$tmp/sums" | grep -E "^[0-9a-f]{64} [ *]bleedability-v[0-9][0-9A-Za-z.+-]*-$host\.tar\.gz\$") || fail "SHA256SUMS.txt lists no $host archive"
  [ "$(printf '%s\n' "$line" | wc -l)" -eq 1 ] || fail "SHA256SUMS.txt lists several $host archives"
  want=${line%% *}
  archive=${line#* ?}
  if [ -n "$version" ] && [ "$archive" != "bleedability-v$version-$host.tar.gz" ]; then
    fail "wanted version $version but the release has $archive"
  fi

  fetch "$base/$archive" "$tmp/archive" || fail "cannot download $base/$archive"
  got=$(sha256 "$tmp/archive")
  [ "$got" = "$want" ] || fail "checksum mismatch for $archive: expected $want, got ${got:-none}. Nothing was installed."

  stage=${archive%.tar.gz}
  tar -xzf "$tmp/archive" -C "$tmp" "$stage/bleedability" || fail "cannot unpack $archive"
  [ -f "$tmp/$stage/bleedability" ] && [ ! -L "$tmp/$stage/bleedability" ] || fail "$archive holds no program"
  chmod 755 "$tmp/$stage/bleedability"
  "$tmp/$stage/bleedability" --version >/dev/null || fail "the program does not run on this system; nothing was installed"

  mkdir -p "$dir"
  # Renamed into place, so a running copy is not overwritten and a failure leaves the old one.
  new=$dir/.bleedability.$$
  cp "$tmp/$stage/bleedability" "$new"
  mv -f "$new" "$dir/bleedability"
  new=
  echo "Installed $("$dir/bleedability" --version) to $dir/bleedability"
  case :$PATH: in
    *:"$dir":*) ;;
    *) echo "$dir is not on your PATH." ;;
  esac
}

main "$@"
