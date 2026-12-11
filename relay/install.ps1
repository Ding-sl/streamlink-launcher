<#
.SYNOPSIS
Installs, or with -Remove uninstalls, the Streamlink Launcher relay for the current Windows user.

.PARAMETER Relay
Which relay to install. PowerShell needs nothing else; Node needs Node.js 20 or later.

.PARAMETER StreamlinkPath
Path of streamlinkw.exe, when it is not found automatically.
#>
[CmdletBinding()]
param(
    [ValidateSet('PowerShell', 'Node')]
    [string]$Relay = 'PowerShell',
    [string]$StreamlinkPath,
    [switch]$Remove
)

# Keep this file ASCII: Windows PowerShell 5.1 misreads UTF-8 without a BOM.
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'

$installDir = Join-Path $env:LOCALAPPDATA 'streamlink-launcher'
$identity = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'identity.json') | ConvertFrom-Json
# Vivaldi reads Chrome's key.
$registryKeys = @('HKCU:\Software\Google\Chrome', 'HKCU:\Software\Microsoft\Edge') |
    ForEach-Object { "$_\NativeMessagingHosts\$($identity.hostName)" }

function Find-Streamlink {
    # streamlinkw.exe is the build without a console window.
    $onPath = Get-Command 'streamlinkw.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
    $candidates = @(
        $(if ($onPath) { $onPath.Source })
        (Join-Path $env:LOCALAPPDATA 'Programs\Streamlink\bin\streamlinkw.exe')
        (Join-Path $env:ProgramFiles 'Streamlink\bin\streamlinkw.exe')
    )
    $found = $candidates | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
    if (-not $found) {
        throw 'Streamlink not found. Install it with "winget install streamlink", or pass -StreamlinkPath.'
    }
    return $found
}

function Find-Node {
    if (-not (Get-Command 'node' -ErrorAction SilentlyContinue)) {
        throw 'Node.js not found. Install it, or use the PowerShell relay.'
    }
    # Version managers such as fnm expose Node through a per-shell link: keep the real path.
    return & node -p 'require(''fs'').realpathSync(process.execPath)'
}

function Write-Json([string]$Path, $Value) {
    # Without a BOM, which browsers and Node reject.
    [IO.File]::WriteAllText($Path, ($Value | ConvertTo-Json), (New-Object Text.UTF8Encoding $false))
}

if ($Remove) {
    $registryKeys | Where-Object { Test-Path $_ } | Remove-Item
    if (Test-Path -LiteralPath $installDir) { Remove-Item -LiteralPath $installDir -Recurse -Force }
    Write-Host 'Streamlink Launcher relay removed.'
    return
}

if (-not $StreamlinkPath) { $StreamlinkPath = Find-Streamlink }
$StreamlinkPath = (Resolve-Path -LiteralPath $StreamlinkPath).Path

if ($Relay -eq 'Node') {
    $script = 'relay.mjs'
    $overlay = 'overlay.mjs'
    $launch = "`"$(Find-Node)`" `"%~dp0$script`""
} else {
    $script = 'relay.ps1'
    $overlay = 'overlay.ps1'
    $launch = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"%~dp0$script`""
}

$null = New-Item -ItemType Directory -Force -Path $installDir
foreach ($file in $script, $overlay, 'overlay-texts.json', 'log-secrets.json') {
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot $file) -Destination $installDir -Force
}
Write-Json (Join-Path $installDir 'config.json') @{ command = @($StreamlinkPath) }

$batPath = Join-Path $installDir 'relay.bat'
Set-Content -LiteralPath $batPath -Encoding OEM -Value @('@echo off', $launch)

$hostManifestPath = Join-Path $installDir 'host.json'
Write-Json $hostManifestPath ([ordered]@{
        name            = $identity.hostName
        description     = 'Streamlink Launcher relay'
        path            = $batPath
        type            = 'stdio'
        allowed_origins = @("chrome-extension://$($identity.extensionId)/")
    })

foreach ($key in $registryKeys) {
    $null = New-Item -Path $key -Force
    Set-ItemProperty -Path $key -Name '(default)' -Value $hostManifestPath
}

Write-Host "Streamlink Launcher relay installed ($Relay)."
Write-Host "  Folder:     $installDir"
Write-Host "  Streamlink: $StreamlinkPath"
