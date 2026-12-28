# Benchmarks bleedability against the Node oracle. Needs hyperfine, node and `npm ci` in tests/oracle.
param(
    [string]$Bin = (Join-Path $PSScriptRoot '..\..\dist\bleedability.exe'),
    [string]$Page = 'wikipedia'
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$Bin = (Resolve-Path $Bin).Path
$hyperfine = (Get-Command hyperfine -ErrorAction SilentlyContinue).Source
if (-not $hyperfine) {
    $hyperfine = Get-ChildItem (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages\sharkdp.hyperfine_*') -Recurse -Filter hyperfine.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $hyperfine) { throw 'hyperfine not found' }

$work = Join-Path ([IO.Path]::GetTempPath()) ("bleedability-bench-" + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path "$work\corpus" | Out-Null
try {
    Get-ChildItem "$root\tests\fixtures\test-pages" -Directory | ForEach-Object {
        Copy-Item "$($_.FullName)\source.html" "$work\corpus\$($_.Name).html"
    }
    Copy-Item "$root\tests\fixtures\test-pages" "$work\pages" -Recurse
    Copy-Item $Bin "$work\bleedability-bench.exe"
    Copy-Item "$root\tests\fixtures\test-pages\$Page\source.html" "$work\page.html"
    $oracle = "$root\tests\oracle\oracle.mjs" -replace '\\', '/'
    Push-Location $work
    try {
        & $hyperfine -N --warmup 3 --export-markdown single.md -n bleedability './bleedability-bench.exe page.html --format json' -n node-readability "node '$oracle' page.html"
        if ($LASTEXITCODE -ne 0) { throw 'single-page benchmark failed' }
        & $hyperfine -N --warmup 1 --runs 5 --export-markdown corpus.md -n bleedability './bleedability-bench.exe --dir corpus --out out-blood --format json' -n node-readability "node '$oracle' --dir pages --out out-node"
        if ($LASTEXITCODE -ne 0) { throw 'corpus benchmark failed' }

        # Peak working set, sampled while the process runs.
        function Get-PeakKiB([string]$Exe, [string]$Arguments) {
            $p = Start-Process $Exe -ArgumentList $Arguments -PassThru -NoNewWindow -RedirectStandardOutput "$work\peak.out"
            $null = $p.Handle
            $peak = 0
            while (-not $p.HasExited) {
                $p.Refresh()
                try { $peak = [Math]::Max($peak, $p.PeakWorkingSet64) } catch {}
                Start-Sleep -Milliseconds 1
            }
            if ($peak -eq 0) { 'n/a (process too short to sample)' } else { "$([int]($peak / 1KB)) KiB" }
        }
        $mine = Get-PeakKiB "$work\bleedability-bench.exe" 'page.html --format json'
        $node = Get-PeakKiB (Get-Command node).Source "`"$oracle`" page.html"
        $cpu = (Get-CimInstance Win32_Processor | Select-Object -First 1).Name.Trim()
        $ram = [Math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB)
        $lines = @(
            '# Benchmark results', '',
            "- Date: $(Get-Date -Format yyyy-MM-dd)",
            "- OS: $([Environment]::OSVersion.VersionString)",
            "- CPU: $cpu, $ram GiB RAM",
            "- Versions: $(& .\bleedability-bench.exe --version), node $(node --version), $(& $hyperfine --version)",
            "- Binary size: $((Get-Item $Bin).Length) bytes",
            "- Peak RSS, single page ($Page): bleedability $mine, node $node",
            '', '## Single page', ''
        ) + (Get-Content single.md -Encoding UTF8) + @('', "## Corpus ($((Get-ChildItem corpus).Count) pages)", '') + (Get-Content corpus.md -Encoding UTF8)
        [IO.File]::WriteAllText("$root\tests\bench\results.md", (($lines -join "`n") + "`n"), (New-Object Text.UTF8Encoding $false))
        Write-Host "wrote $root\tests\bench\results.md"
    } finally { Pop-Location }
} finally { Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue }
