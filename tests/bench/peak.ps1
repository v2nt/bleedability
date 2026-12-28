# Prints the peak working set in KiB of one run of $env:BENCH_EXE with $env:BENCH_ARGS.
# The counter is read from the process handle after exit, so short runs are not missed.
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class Mem {
    [StructLayout(LayoutKind.Sequential)]
    public struct Counters {
        public uint cb, PageFaultCount;
        public UIntPtr PeakWorkingSetSize, WorkingSetSize, QuotaPeakPagedPoolUsage, QuotaPagedPoolUsage,
            QuotaPeakNonPagedPoolUsage, QuotaNonPagedPoolUsage, PagefileUsage, PeakPagefileUsage;
    }
    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool K32GetProcessMemoryInfo(IntPtr process, out Counters counters, uint size);
}
'@
$p = Start-Process $env:BENCH_EXE -ArgumentList $env:BENCH_ARGS -PassThru -WindowStyle Hidden -RedirectStandardOutput "$env:BENCH_OUT"
$handle = $p.Handle
$p.WaitForExit()
if ($p.ExitCode -ne 0) { throw "exit $($p.ExitCode)" }
$c = New-Object Mem+Counters
if (-not [Mem]::K32GetProcessMemoryInfo($handle, [ref]$c, [Runtime.InteropServices.Marshal]::SizeOf($c))) { throw 'no memory counters' }
[long]($c.PeakWorkingSetSize.ToUInt64() / 1024)
