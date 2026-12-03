#Requires -Version 5.1
<#
.SYNOPSIS
    Starts the branch-only AI milestone preview using PHP's built-in web server.
.DESCRIPTION
    Run this script from anywhere. It serves the directory containing the script,
    opens milestone-preview.html in your default browser, and leaves the PHP
    server running in its own window until you close that window or stop PHP.
    Does not change production, deploy Hostinger files, or merge the PR.
.EXAMPLE
    .\Start-MilestonePreview.ps1
.EXAMPLE
    .\Start-MilestonePreview.ps1 -Port 8080
#>
[CmdletBinding()]
param(
    [ValidateRange(1024, 65535)]
    [int]$Port = 8000
)

$ErrorActionPreference = 'Stop'

$previewFile = Join-Path $PSScriptRoot 'milestone-preview.html'
if (-not (Test-Path -LiteralPath $previewFile -PathType Leaf)) {
    throw "Preview file not found: $previewFile. Switch to the milestone preview branch."
}

$phpCommand = Get-Command php -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $phpCommand) {
    throw "PHP was not found on PATH. Install PHP CLI, add php.exe to PATH, and rerun this script."
}
$phpPath = $phpCommand.Source

# Avoid opening an unrelated web server on an already-used port.
$listener = [System.Net.Sockets.TcpClient]::new()
try {
    $listener.Connect('127.0.0.1', $Port)
    throw "Port $Port is already in use. Rerun with -Port 8080 (or another free port)."
}
catch [System.Net.Sockets.SocketException] {
    # Expected: no service is currently listening.
}
finally {
    $listener.Dispose()
}

$url = "http://127.0.0.1:$Port/milestone-preview.html"
Write-Host "Starting PHP from: $PSScriptRoot"
Write-Host "PHP executable: $phpPath"

# Start-Process creates a separate console for the server on Windows.
# Closing that server window stops the preview; keep it open while testing.
$server = Start-Process -FilePath $phpPath `
    -ArgumentList @('-S', "127.0.0.1:$Port") `
    -WorkingDirectory $PSScriptRoot -PassThru

$ready = $false
for ($attempt = 0; $attempt -lt 20; $attempt++) {
    Start-Sleep -Milliseconds 250
    $server.Refresh()
    if ($server.HasExited) {
        throw "PHP exited unexpectedly (code $($server.ExitCode)). Check the PHP server console."
    }

    $connection = [System.Net.Sockets.TcpClient]::new()
    try {
        $connection.Connect('127.0.0.1', $Port)
        $ready = $true
        break
    }
    catch [System.Net.Sockets.SocketException] {
        # Server still starting.
    }
    finally {
        $connection.Dispose()
    }
}

if (-not $ready) {
    throw "PHP did not accept connections on port $Port. Check its console window."
}

Write-Host "Preview running: $url"
Write-Host "Close the PHP server window to stop the preview."
Start-Process $url
