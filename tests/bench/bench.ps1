# Benchmarks bleedability against the Node oracle. Needs node and `npm ci` in tests/oracle.
param(
    [string]$Bin,
    [string]$Page = 'wikipedia',
    [Parameter(ValueFromRemainingArguments)][string[]]$Rest
)
# $PSScriptRoot is empty inside param defaults in Windows PowerShell 5.1 with -File.
if (-not $Bin) { $Bin = Join-Path $PSScriptRoot '..\..\dist\bleedability.exe' }
& node (Join-Path $PSScriptRoot 'bench.mjs') --bin $Bin --page $Page @Rest
exit $LASTEXITCODE
