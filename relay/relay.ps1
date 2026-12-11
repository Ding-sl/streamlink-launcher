# Native messaging relay, PowerShell version. Must behave exactly like relay.mjs:
# docs/relay-protocol.md is the contract, tests/relay.test.ts checks both.
#
# Keep this file ASCII: Windows PowerShell 5.1 misreads UTF-8 without a BOM.
# Nothing but the response may reach stdout, so discard or capture every other output.

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'

$MaxMessageBytes = 4096
$MaxOffsetSeconds = 7 * 24 * 3600
$StartupTimeoutSeconds = 20
$SettleSeconds = 3
$PollIntervalMs = 200
$LogRetentionHours = 24
$HiddenWindow = [uint16]0

# \A and \z rather than ^ and $, which would accept a trailing newline.
$KindPattern = '\A(live|video)\z'
$ChannelPattern = '\A[a-z0-9_]{1,25}\z'
$VideoIdPattern = '\A[0-9]{1,20}\z'
$StreamsPattern = '\A[a-z0-9_]+(,[a-z0-9_]+){0,9}\z'
$LanguagePattern = '\A(en|fr)\z'

$logDir = Join-Path $PSScriptRoot 'logs'

function New-Failure([string]$Code, [string]$Detail) {
    return @{ ok = $false; code = $Code; detail = $Detail }
}

function Read-Bytes([IO.Stream]$Stream, [int]$Count) {
    $buffer = New-Object byte[] $Count
    $offset = 0
    while ($offset -lt $Count) {
        $read = $Stream.Read($buffer, $offset, $Count - $offset)
        if ($read -eq 0) { throw 'incomplete message' }
        $offset += $read
    }
    # The leading comma stops PowerShell from unrolling the array.
    return , $buffer
}

function Read-Message {
    $stdin = [Console]::OpenStandardInput()
    $length = [BitConverter]::ToUInt32((Read-Bytes $stdin 4), 0)
    if ($length -gt $MaxMessageBytes) { throw 'message too long' }
    $json = [Text.Encoding]::UTF8.GetString((Read-Bytes $stdin $length))
    # PowerShell would unroll a list of one object.
    if ($json -notmatch '\A\s*\{') { throw 'not an object' }
    return $json | ConvertFrom-Json
}

function Write-Message([hashtable]$Response) {
    $body = [Text.Encoding]::UTF8.GetBytes(($Response | ConvertTo-Json -Compress))
    $stdout = [Console]::OpenStandardOutput()
    $stdout.Write([BitConverter]::GetBytes([uint32]$body.Length), 0, 4)
    $stdout.Write($body, 0, $body.Length)
    $stdout.Flush()
}

function Assert-Matches($Value, [string]$Pattern, [string]$Name) {
    if ($Value -isnot [string] -or -not [regex]::IsMatch($Value, $Pattern)) { throw "bad $Name" }
}

function Format-Offset([int]$Seconds) {
    return '{0}h{1}m{2}s' -f [Math]::Floor($Seconds / 3600), [Math]::Floor(($Seconds % 3600) / 60), ($Seconds % 60)
}

# VLC shows the first line of the overlay file over the picture.
function Get-PlayerArgs([string]$OverlayPath) {
    # Streamlink splits the value like a shell, hence the quotes and the forward slashes.
    $file = $OverlayPath.Replace('\', '/')
    return "--player-args=--sub-source=marq --marq-position=8 --marq-file=`"$file`""
}

function Get-StreamlinkArgs($Request, [string]$LogPath, [string]$OverlayPath) {
    # Never log at the debug level: it would write the user's Twitch token to the log.
    $arguments = @('--loglevel', 'info', '--logfile', $LogPath, (Get-PlayerArgs $OverlayPath))
    Assert-Matches $Request.kind $KindPattern 'kind'
    Assert-Matches $Request.streams $StreamsPattern 'streams'

    if ($Request.kind -ceq 'live') {
        Assert-Matches $Request.channel $ChannelPattern 'channel'
        return $arguments + @("https://www.twitch.tv/$($Request.channel)", $Request.streams)
    }
    Assert-Matches $Request.videoId $VideoIdPattern 'videoId'
    $offset = $Request.offsetSeconds
    $isInteger = $offset -is [int] -or $offset -is [long]
    if (-not $isInteger -or $offset -lt 0 -or $offset -gt $MaxOffsetSeconds) { throw 'bad offsetSeconds' }
    if ($offset -gt 0) { $arguments += @('--hls-start-offset', (Format-Offset $offset)) }
    return $arguments + @("https://www.twitch.tv/videos/$($Request.videoId)", $Request.streams)
}

# The files of a session only differ by their extension.
function Get-PidPath([string]$SessionPath) {
    return [IO.Path]::ChangeExtension($SessionPath, '.pid')
}

function Test-SessionRunning([string]$SessionPath) {
    $pidPath = Get-PidPath $SessionPath
    if (-not (Test-Path -LiteralPath $pidPath)) { return $false }
    $streamlinkId = [int][IO.File]::ReadAllText($pidPath)
    return [bool](Get-Process -Id $streamlinkId -ErrorAction SilentlyContinue)
}

function New-LogPath {
    $null = New-Item -ItemType Directory -Force -Path $logDir
    $expiry = (Get-Date).AddHours(-$LogRetentionHours)
    foreach ($file in @(Get-ChildItem -LiteralPath $logDir -File)) {
        try {
            if (Test-SessionRunning $file.FullName) { continue }
            if ($file.LastWriteTime -lt $expiry) { Remove-Item -LiteralPath $file.FullName -Force }
            # The overlay helper normally does it, unless the computer was shut down during a stream.
            elseif ($file.Extension -eq '.log') { Hide-FileSecrets $file.FullName }
        } catch {
            # In use, or just deleted by another launch: never a reason not to launch.
        }
    }
    return Join-Path $logDir "$([guid]::NewGuid()).log"
}

function Read-Log([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) { return '' }
    # ReadWrite sharing: Streamlink still has the file open.
    $stream = [IO.File]::Open($Path, 'Open', 'Read', 'ReadWrite')
    try { return (New-Object IO.StreamReader($stream, [Text.Encoding]::UTF8)).ReadToEnd() }
    finally { $stream.Dispose() }
}

# Hides stream URLs, which hold access tokens.
function Hide-Secrets([string]$Text) {
    $secretsPath = Join-Path $PSScriptRoot 'log-secrets.json'
    $secrets = Get-Content -Raw -Encoding UTF8 -LiteralPath $secretsPath | ConvertFrom-Json
    return $Text -creplace $secrets.pattern, $secrets.replacement
}

function Hide-FileSecrets([string]$Path) {
    $text = Read-Log $Path
    $safeText = Hide-Secrets $text
    if ($safeText -cne $text) { [IO.File]::WriteAllText($Path, $safeText) }
}

function Get-FailureFromLog([string]$Log) {
    $errorLine = @($Log -split '\r?\n' | Where-Object { $_.StartsWith('error: ') }) | Select-Object -Last 1
    $detail = if ($errorLine) { $errorLine.Substring('error: '.Length) } else { '' }
    $code = if ($detail.Contains('No playable streams found')) { 'stream_unavailable' } else { 'streamlink_failed' }
    return New-Failure $code (Hide-Secrets $detail)
}

function Test-WaitingForAd([string]$Log) {
    return ($Log -split 'Resuming stream output')[-1].Contains('Waiting for pre-roll ads')
}

# Starts a program that outlives the relay, and returns its process ID.
# Through WMI, as Firefox kills whatever its relay has started itself: see docs/adr/0009.
function Start-Hidden([string]$FilePath, [string[]]$Arguments) {
    $quoted = $Arguments | ForEach-Object { if ($_ -match '[\s"]') { '"' + $_.Replace('"', '\"') + '"' } else { $_ } }
    $startup = New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = $HiddenWindow }
    $result = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{
        CommandLine = "`"$FilePath`" $quoted"; ProcessStartupInformation = $startup
    }
    if ($result.ReturnValue -ne 0) { throw "could not start $FilePath (Windows error $($result.ReturnValue))" }
    return [int]$result.ProcessId
}

# Shows ads in VLC for as long as Streamlink runs. Outlives the relay.
function Start-Overlay([hashtable]$Session, [int]$StreamlinkId) {
    $null = Start-Hidden (Join-Path $PSHOME 'powershell.exe') @(
        '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $PSScriptRoot 'overlay.ps1'),
        $Session.logPath, $Session.overlayPath, "$StreamlinkId", $Session.language
    )
}

# Returns once Streamlink is playing, after announcing any ad, or has failed to start.
function Start-Streamlink([hashtable]$Session) {
    $configPath = Join-Path $PSScriptRoot 'config.json'
    $command = @((Get-Content -Raw -Encoding UTF8 -LiteralPath $configPath | ConvertFrom-Json).command)
    # Without this file, VLC would show a default text.
    [IO.File]::WriteAllText($Session.overlayPath, ' ')
    try {
        $streamlinkId = Start-Hidden $command[0] (@($command | Select-Object -Skip 1) + $Session.arguments)
    } catch {
        return New-Failure 'streamlink_not_found' $_.Exception.Message
    }
    # Nothing if Streamlink has already stopped.
    $process = Get-Process -Id $streamlinkId -ErrorAction SilentlyContinue
    [IO.File]::WriteAllText((Get-PidPath $Session.logPath), $streamlinkId)
    Start-Overlay $Session $streamlinkId

    $deadline = (Get-Date).AddSeconds($StartupTimeoutSeconds)
    $hasAnnouncedAd = $false
    $playingSince = $null
    while ($true) {
        Start-Sleep -Milliseconds $PollIntervalMs
        # Sampled before reading the log, so the log of an exited process is complete.
        $isOver = -not $process -or $process.HasExited
        $log = Read-Log $Session.logPath
        if ($isOver) { return Get-FailureFromLog $log }

        if (Test-WaitingForAd $log) {
            if (-not $hasAnnouncedAd) { Write-Message @{ event = 'ad' } }
            $hasAnnouncedAd = $true
            $playingSince = $null
        } elseif ($log.Contains('Starting player')) {
            # Streamlink logs this before it opens the stream, which may still fail.
            if (-not $playingSince) { $playingSince = Get-Date }
            if ((Get-Date) -ge $playingSince.AddSeconds($SettleSeconds)) { return @{ ok = $true } }
        } elseif ((Get-Date) -ge $deadline) {
            # Slow but still running: let it go on.
            return @{ ok = $true }
        }
    }
}

function Invoke-Relay {
    $logPath = New-LogPath
    $overlayPath = [IO.Path]::ChangeExtension($logPath, '.txt')
    try {
        $request = Read-Message
        Assert-Matches $request.language $LanguagePattern 'language'
        $arguments = Get-StreamlinkArgs $request $logPath $overlayPath
    } catch {
        return New-Failure 'invalid_request' $_.Exception.Message
    }
    return Start-Streamlink @{
        logPath = $logPath; overlayPath = $overlayPath; language = $request.language; arguments = $arguments
    }
}

try { $response = Invoke-Relay }
catch { $response = New-Failure 'relay_error' $_.Exception.Message }
Write-Message $response
