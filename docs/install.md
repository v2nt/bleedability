# Install bleedability

[Home](../README.md) · [CLI guide](cli.md) · [Release contents](packaging.md#release)

## From a release

These commands install the latest [GitHub release](https://github.com/v2nt/bleedability/releases). You can also download and unpack an archive yourself. Verify it against the release’s `SHA256SUMS.txt`.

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

If PowerShell answers that running scripts is disabled, run the downloaded script with `powershell -ExecutionPolicy Bypass -File .\install.ps1 -AddToPath`.

Open a new terminal to pick up the PATH change. The default directory is `%LOCALAPPDATA%\Programs\bleedability`.

Both [install scripts](packaging.md#install-scripts) verify the archive against checksums from the same release. Inspect the scripts before running them. Confirm the result with `bleedability --version`.

## From source

With [Blood 0.0.30](https://github.com/anomalyco/blood/releases/tag/v0.0.30), Clang and the LLVM linker on your PATH, run these commands from a checkout.

```sh
blood pkg fetch
blood build bleedability.main --lto full -o dist/bleedability
./dist/bleedability --version
```

The release programs use about 10% fewer CPU cycles than this build. `bash scripts/build.sh dist/bleedability` makes the same kind of program from a profile of the test pages; it also needs Node.js and the `llvm-profdata` of your Clang.

On Windows use `dist/bleedability.exe` for both the build output and the version check. Put the executable in a directory on your PATH to call it as `bleedability` from anywhere.
