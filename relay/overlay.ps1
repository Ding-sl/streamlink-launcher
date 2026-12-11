# Tells VLC what to show during ads, then hides the secrets of the Streamlink log.
# PowerShell version: must behave exactly like overlay.mjs.
#
# Keep this file ASCII: Windows PowerShell 5.1 misreads UTF-8 without a BOM.
param(
    [Parameter(Mandatory)][string]$LogPath,
    [Parameter(Mandatory)][string]$OverlayPath,
    [Parameter(Mandatory)][int]$StreamlinkId,
    [Parameter(Mandatory)][string]$Language
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'

$PollIntervalMs = 500
$NoText = ' '

$textsPath = Join-Path $PSScriptRoot 'overlay-texts.json'
$texts = (Get-Content -Raw -Encoding UTF8 -LiteralPath $textsPath | ConvertFrom-Json).$Language

function Get-OverlayText([string]$Log) {
    $recentLog = ($Log -split 'Resuming stream output')[-1]
    if (-not $recentLog.Contains('Filtering out segments')) { return $NoText }
    $duration = [regex]::Matches($recentLog, 'advertisement break of (\d+) second') | Select-Object -Last 1
    if ($duration) { return $texts.timedAd.Replace('{seconds}', $duration.Groups[1].Value) }
    return $texts.ad
}

$streamlink = Get-Process -Id $StreamlinkId -ErrorAction SilentlyContinue
$shownText = $NoText
while ($streamlink -and -not $streamlink.HasExited) {
    try {
        $text = Get-OverlayText (Get-Content -Raw -Encoding UTF8 -LiteralPath $LogPath)
        if ($text -cne $shownText) {
            # UTF-8 without a BOM, which VLC would show.
            [IO.File]::WriteAllText($OverlayPath, $text)
            $shownText = $text
        }
    } catch {
        # File not created yet, or locked: try again at the next poll.
    }
    Start-Sleep -Milliseconds $PollIntervalMs
}

# Leaves the relay enough time to read the log of a failed launch.
Start-Sleep -Milliseconds $PollIntervalMs
$log = [string](Get-Content -Raw -Encoding UTF8 -LiteralPath $LogPath)
$secretsPath = Join-Path $PSScriptRoot 'log-secrets.json'
$secrets = Get-Content -Raw -Encoding UTF8 -LiteralPath $secretsPath | ConvertFrom-Json
$safeLog = $log -creplace $secrets.pattern, $secrets.replacement
if ($safeLog -cne $log) { [IO.File]::WriteAllText($LogPath, $safeLog) }
