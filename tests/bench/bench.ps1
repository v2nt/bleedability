# Benchmarks bleedability against the Node oracle. Needs node and `npm ci` in tests/oracle.
param(
    [string]$Bin = (Join-Path $PSScriptRoot '..\..\dist\bleedability.exe'),
    [string]$Page = 'wikipedia',
    [Parameter(ValueFromRemainingArguments)][string[]]$Rest
)
& node (Join-Path $PSScriptRoot 'bench.mjs') --bin $Bin --page $Page @Rest
exit $LASTEXITCODE
