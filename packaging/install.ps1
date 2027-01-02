# Installs bleedability on Windows (x86_64). Works in Windows PowerShell 5.1 and PowerShell 7.
#   .\install.ps1 [-Version 0.2.0] [-InstallDir DIR] [-AddToPath]
# -BaseUrl names a folder with the release files, for a mirror or a test.
# The archive is unpacked only if its SHA-256 equals the one in the release's SHA256SUMS.txt.
param(
    [string]$Version = '',
    [string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'Programs\bleedability'),
    [string]$BaseUrl = $env:BLEEDABILITY_BASE_URL,
    [switch]$AddToPath
)

# In a function, so that a download of this script that breaks off runs nothing.
function Install-Bleedability {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'
    $repo = 'https://github.com/v2nt/bleedability'
    $windowsHost = 'windows-x86_64'
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

    if (-not [Environment]::Is64BitOperatingSystem) { throw "there is no build for 32-bit Windows; build from source, see $repo" }
    $wanted = $Version -replace '^v', ''
    if ($BaseUrl) { $base = $BaseUrl.TrimEnd('/') }
    elseif ($wanted) { $base = "$repo/releases/download/v$wanted" }
    else { $base = "$repo/releases/latest/download" }

    $tmp = Join-Path ([IO.Path]::GetTempPath()) ('bleedability-' + [Guid]::NewGuid())
    New-Item -ItemType Directory -Path $tmp | Out-Null
    $new = $null
    try {
        $sums = Join-Path $tmp 'SHA256SUMS.txt'
        Invoke-WebRequest -UseBasicParsing -Uri "$base/SHA256SUMS.txt" -OutFile $sums
        # Exactly one line may name an archive for this system.
        $found = @(Get-Content $sums | Where-Object { $_ -cmatch "^[0-9a-f]{64} [ *]bleedability-v[0-9][0-9A-Za-z.+-]*-$windowsHost\.zip$" })
        if ($found.Count -ne 1) { throw "SHA256SUMS.txt lists $($found.Count) $windowsHost archives instead of one" }
        $want = $found[0].Substring(0, 64)
        $archive = $found[0].Substring(66)
        if ($wanted -and $archive -cne "bleedability-v$wanted-$windowsHost.zip") { throw "wanted version $wanted but the release has $archive" }

        $zip = Join-Path $tmp 'archive.zip'
        Invoke-WebRequest -UseBasicParsing -Uri "$base/$archive" -OutFile $zip
        # .NET, because Windows PowerShell started from PowerShell 7 inherits module folders that hide
        # Get-FileHash and Expand-Archive.
        $sha = [Security.Cryptography.SHA256]::Create()
        try { $got = [BitConverter]::ToString($sha.ComputeHash([IO.File]::ReadAllBytes($zip))).Replace('-', '').ToLowerInvariant() }
        finally { $sha.Dispose() }
        if ($got -cne $want) { throw "checksum mismatch for ${archive}: expected $want, got $got. Nothing was installed." }

        Add-Type -AssemblyName System.IO.Compression.FileSystem
        [IO.Compression.ZipFile]::ExtractToDirectory($zip, (Join-Path $tmp 'out'))
        $program = Join-Path $tmp ('out\' + ($archive -replace '\.zip$', '') + '\bleedability.exe')
        if (-not (Test-Path -LiteralPath $program -PathType Leaf)) { throw "$archive holds no program" }
        & $program --version | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'the program does not run on this system; nothing was installed' }

        New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
        $target = Join-Path $InstallDir 'bleedability.exe'
        # Copied beside the target first, so a failed copy leaves the old program.
        $new = Join-Path $InstallDir ('.bleedability-' + $PID + '.exe')
        Copy-Item -LiteralPath $program -Destination $new
        Move-Item -LiteralPath $new -Destination $target -Force
        $new = $null
        Write-Output "Installed $(& $target --version) to $target"

        $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
        if (($env:Path -split ';') -notcontains $InstallDir -and ("$userPath" -split ';') -notcontains $InstallDir) {
            if ($AddToPath) {
                [Environment]::SetEnvironmentVariable('Path', ("$userPath".TrimEnd(';') + ';' + $InstallDir).TrimStart(';'), 'User')
                Write-Output 'Added it to your PATH. Open a new terminal to use it.'
            }
            else { Write-Output "$InstallDir is not on your PATH. Run again with -AddToPath to add it." }
        }
    }
    finally {
        if ($new) { Remove-Item -Force -LiteralPath $new -ErrorAction SilentlyContinue }
        Remove-Item -Recurse -Force -LiteralPath $tmp -ErrorAction SilentlyContinue
    }
}

Install-Bleedability
