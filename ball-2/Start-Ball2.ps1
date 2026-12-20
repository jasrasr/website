[CmdletBinding()]
param([ValidatePattern('^[a-z0-9][a-z0-9-]*$')][string]$Game = 'toss-off', [switch]$Live, [switch]$Demo, [switch]$SetupOnly, [switch]$NoInstall, [switch]$NoBrowser, [switch]$KeepTestKey)
$ErrorActionPreference = 'Stop'
if ($Demo -and $Live) { throw 'Choose either -Demo or -Live, not both.' }
if ($KeepTestKey -and -not $Live) { throw '-KeepTestKey requires -Live.' }
$games = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'games.json') -Raw | ConvertFrom-Json
if ($null -eq $games.PSObject.Properties[$Game]) {
    throw "Unknown Ball 2 game: $Game. Available games: $($games.PSObject.Properties.Name -join ', ')."
}
$gameDir = Join-Path $PSScriptRoot $Game
$entry = Join-Path $gameDir 'server.js'
if (-not (Test-Path -LiteralPath $entry -PathType Leaf)) { throw "Game entry point not found: $entry" }
# Resolve the mode before installing anything or starting a server.
if (-not ($SetupOnly -or $Demo -or $Live)) {
    do {
        $selection = Read-Host 'Launch mode: [D] Demo (default), [L] Live, [Q] Quit'
        if ($null -eq $selection) { return }
        $selection = $selection.Trim().ToLowerInvariant()
        if ($selection -in @('q', 'quit')) { return }
        if ($selection -in @('', 'd', 'demo', 'l', 'live')) { break }
        Write-Host 'Enter D for Demo, L for Live, or Q to quit.'
    } while ($true)
    $Live = $selection -in @('l', 'live')
}

function Test-NodeVersion {
    $node = Get-Command node.exe -ErrorAction SilentlyContinue
    if (-not $node) { return $false }
    $version = & $node.Source -p 'process.versions.node'
    return ($LASTEXITCODE -eq 0 -and $version -match '^(\d+)\.' -and [int]$Matches[1] -ge 22)
}
if (-not (Test-NodeVersion)) {
    if ($NoInstall) { throw 'Node.js 22 or newer is required. Install Node LTS, then rerun this script.' }
    if (-not (Get-Command winget.exe -ErrorAction SilentlyContinue)) {
        throw 'winget is unavailable. Install Node LTS from https://nodejs.org/ then reopen PowerShell and rerun.'
    }
    Write-Host 'Installing Node.js LTS with winget…'
    winget install --id OpenJS.NodeJS.LTS --exact --source winget
    if ($LASTEXITCODE -ne 0) { throw 'winget could not install Node. Install Node LTS from https://nodejs.org/ and rerun.' }
    $env:Path = @(
        [Environment]::GetEnvironmentVariable('Path', 'Machine')
        [Environment]::GetEnvironmentVariable('Path', 'User')
        $env:Path
    ) -join ';'
    if (-not (Test-NodeVersion)) { throw 'Node installed but was not found. Open a fresh PowerShell window and rerun.' }
}
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw 'npm is missing. Repair or reinstall Node.js LTS.' }
Push-Location -LiteralPath $PSScriptRoot
$previousLan = $env:BALL2_LAN
$previousOpenBrowser = $env:BALL2_OPEN_BROWSER
$previousTestKey = $env:BALL2_KEEP_TEST_KEY
try {
    if ($NoInstall -and -not (Test-Path -LiteralPath 'node_modules/ws/package.json')) {
        throw 'Dependencies are missing. Run npm ci in the ball-2 folder first.'
    }
    if (-not $NoInstall) {
        npm.cmd ci --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'npm could not install the game dependency.' }
    }
    if ($SetupOnly) { return }
    $env:BALL2_LAN = if ($Live) { '1' } else { '0' }
    $env:BALL2_OPEN_BROWSER = if ($NoBrowser) { '0' } else { '1' }
    $env:BALL2_KEEP_TEST_KEY = if ($Live -and $KeepTestKey) { '1' } else { '0' }
    Push-Location -LiteralPath $gameDir
    try {
        node.exe $entry
        if ($LASTEXITCODE -ne 0) { throw 'The game server did not start or exited with an error.' }
    } finally { Pop-Location }
} finally {
    $env:BALL2_LAN = $previousLan
    $env:BALL2_OPEN_BROWSER = $previousOpenBrowser
    $env:BALL2_KEEP_TEST_KEY = $previousTestKey
    Pop-Location
}
