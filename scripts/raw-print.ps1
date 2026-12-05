# raw-print.ps1 - Send a raw ESC/POS binary file to a Windows printer via spooler.
# Usage:
#   powershell -ExecutionPolicy Bypass -File scripts\raw-print.ps1 -PrinterName "BIXOLON SPP-R310" -FilePath C:\path\file.bin
param(
  [Parameter(Mandatory=$true)][string]$PrinterName,
  [Parameter(Mandatory=$true)][string]$FilePath
)

$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public static class RawPrinterHelper
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct DOCINFOA
    {
        [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
        [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
        [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
    }

    [DllImport("winspool.drv", EntryPoint = "OpenPrinterA", SetLastError = true, CharSet = CharSet.Ansi, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool OpenPrinter(string szPrinter, out IntPtr hPrinter, IntPtr pd);

    [DllImport("winspool.drv", EntryPoint = "ClosePrinter", SetLastError = true)]
    public static extern bool ClosePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "StartDocPrinterA", SetLastError = true, CharSet = CharSet.Ansi, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool StartDocPrinter(IntPtr hPrinter, Int32 level, ref DOCINFOA di);

    [DllImport("winspool.drv", EntryPoint = "EndDocPrinter", SetLastError = true)]
    public static extern bool EndDocPrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "StartPagePrinter", SetLastError = true)]
    public static extern bool StartPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "EndPagePrinter", SetLastError = true)]
    public static extern bool EndPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "WritePrinter", SetLastError = true)]
    public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, Int32 dwCount, out Int32 dwWritten);
}
'@

function Send-Raw([byte[]]$bytes) {
    $hPrinter = [IntPtr]::Zero
    if (-not [RawPrinterHelper]::OpenPrinter($PrinterName, [ref]$hPrinter, [IntPtr]::Zero)) {
        throw "OpenPrinter failed: $PrinterName (code $([Runtime.InteropServices.Marshal]::GetLastWin32Error()))"
    }
    try {
        # Try several datatypes - some drivers reject RAW and prefer TEXT or empty
        $dataTypes = @('RAW', 'TEXT', '')
        $lastErr = ''
        foreach ($dt in $dataTypes) {
            $di = New-Object RawPrinterHelper+DOCINFOA
            $di.pDocName = "CashierPOS Raw Print"
            $di.pDataType = $dt
            if ([RawPrinterHelper]::StartDocPrinter($hPrinter, 1, [ref]$di)) {
                try {
                    if (-not [RawPrinterHelper]::StartPagePrinter($hPrinter)) { throw "StartPagePrinter failed" }
                    $unmanagedBytes = [Runtime.InteropServices.Marshal]::AllocCoTaskMem($bytes.Length)
                    try {
                        [Runtime.InteropServices.Marshal]::Copy($bytes, 0, $unmanagedBytes, $bytes.Length)
                        $written = 0
                        if (-not [RawPrinterHelper]::WritePrinter($hPrinter, $unmanagedBytes, $bytes.Length, [ref]$written)) {
                            throw "WritePrinter failed (code $([Runtime.InteropServices.Marshal]::GetLastWin32Error()))"
                        }
                    } finally {
                        [Runtime.InteropServices.Marshal]::FreeCoTaskMem($unmanagedBytes)
                    }
                    [RawPrinterHelper]::EndPagePrinter($hPrinter) | Out-Null
                    [RawPrinterHelper]::EndDocPrinter($hPrinter) | Out-Null
                    return $true
                } catch {
                    $lastErr = $_.Exception.Message
                    try { [RawPrinterHelper]::EndDocPrinter($hPrinter) | Out-Null } catch {}
                }
            } else {
                $lastErr = "StartDocPrinter($dt) failed (code $([Runtime.InteropServices.Marshal]::GetLastWin32Error()))"
            }
        }
        throw "All datatypes failed: $lastErr"
    } finally {
        [RawPrinterHelper]::ClosePrinter($hPrinter) | Out-Null
    }
}

$raw = [System.IO.File]::ReadAllBytes($FilePath)
$ok = Send-Raw -bytes $raw
Write-Host "RAW print sent: $($raw.Length) bytes to $PrinterName"