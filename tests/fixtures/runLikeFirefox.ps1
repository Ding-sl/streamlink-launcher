# Runs a relay the way Firefox does on Windows: in a job object which it terminates as soon
# as the relay has exited, along with every process left in it.
#   powershell -File runLikeFirefox.ps1 <program> <arguments...>
#
# Keep this file ASCII: Windows PowerShell 5.1 misreads UTF-8 without a BOM.
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'

Add-Type -Namespace Native -Name Job -MemberDefinition @'
[StructLayout(LayoutKind.Sequential)]
public struct ExtendedLimits {
    public long PerProcessTime, PerJobTime;
    public uint LimitFlags;
    public UIntPtr MinWorkingSet, MaxWorkingSet;
    public uint ActiveProcesses;
    public UIntPtr Affinity;
    public uint Priority, Scheduling;
    public ulong Io1, Io2, Io3, Io4, Io5, Io6;
    public UIntPtr ProcessMemory, JobMemory, PeakProcessMemory, PeakJobMemory;
}
[DllImport("kernel32.dll", SetLastError = true)]
public static extern IntPtr CreateJobObjectW(IntPtr security, IntPtr name);
[DllImport("kernel32.dll", SetLastError = true)]
public static extern bool SetInformationJobObject(IntPtr job, int kind, ref ExtendedLimits limits, int size);
[DllImport("kernel32.dll", SetLastError = true)]
public static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
[DllImport("kernel32.dll")]
public static extern bool TerminateJobObject(IntPtr job, uint exitCode);
'@

$ExtendedLimitInformation = 9
$BreakawayAllowed = 0x800

$job = [Native.Job]::CreateJobObjectW([IntPtr]::Zero, [IntPtr]::Zero)
$limits = New-Object Native.Job+ExtendedLimits
$limits.LimitFlags = $BreakawayAllowed
$size = [Runtime.InteropServices.Marshal]::SizeOf([type]$limits.GetType())
if (-not [Native.Job]::SetInformationJobObject($job, $ExtendedLimitInformation, [ref]$limits, $size)) { throw 'no limits' }
# This script joins the job too, so that the relay is in it from the start.
if (-not [Native.Job]::AssignProcessToJobObject($job, [Diagnostics.Process]::GetCurrentProcess().Handle)) { throw 'no job' }

$start = New-Object Diagnostics.ProcessStartInfo
$start.FileName = $args[0]
$start.Arguments = ($args | Select-Object -Skip 1 | ForEach-Object { "`"$_`"" }) -join ' '
# The relay inherits the standard streams.
$start.UseShellExecute = $false
[Diagnostics.Process]::Start($start).WaitForExit()
$null = [Native.Job]::TerminateJobObject($job, 0)
