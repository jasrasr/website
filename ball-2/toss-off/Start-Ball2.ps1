[CmdletBinding()]
param([switch]$Live, [switch]$Demo, [switch]$SetupOnly, [switch]$NoInstall, [switch]$NoBrowser, [switch]$KeepTestKey)
$ErrorActionPreference = 'Stop'

# Keep existing Toss Count launch commands working after moving setup to ball-2/.
$root = Split-Path -Parent $PSScriptRoot
& (Join-Path $root 'Start-Ball2.ps1') -Game 'toss-off' @PSBoundParameters
