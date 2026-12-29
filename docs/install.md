# Install bleedability

[Home](../README.md) · [CLI guide](cli.md) · [Release contents](packaging.md#release)

## From source

With [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26), Clang and the LLVM linker on your PATH, run these commands from a checkout.

```sh
blood pkg fetch
blood build bleedability.main -o dist/bleedability
./dist/bleedability --version
```

On Windows use `dist/bleedability.exe` for both the build output and the version check. Put the executable in a directory on your PATH to call it as `bleedability` from anywhere.

## From a release

These commands need a published [GitHub release](https://github.com/v2nt/bleedability/releases) with installer assets. Until then, use the source build above. You can also download and unpack an archive yourself. Verify it against the release’s `SHA256SUMS.txt`.

**Linux x64 and arm64, macOS Apple silicon**

```sh
curl -fsSL https://github.com/v2nt/bleedability/releases/latest/download/install.sh | sh
```

The default location is `~/.local/bin`. Add it to your PATH if needed. Linux requires glibc 2.34 or newer. Alpine with musl and Intel Macs have no prebuilt release.

**Windows x64 · PowerShell**

```powershell
Invoke-WebRequest https://github.com/v2nt/bleedability/releases/latest/download/install.ps1 -OutFile ./install.ps1
./install.ps1 -AddToPath
```

Open a new terminal to pick up the PATH change. The default directory is `%LOCALAPPDATA%\Programs\bleedability`.

Both [install scripts](packaging.md#install-scripts) verify the archive against checksums from the same release. Inspect the scripts before running them. Confirm the result with `bleedability --version`.
