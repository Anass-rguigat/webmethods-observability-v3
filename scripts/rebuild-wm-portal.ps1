# Rebuild only the wm-portal Docker image (fresh Angular bundle) and restart the container.
$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location (Join-Path $RepoRoot 'docker')
Write-Host '==> docker compose build --no-cache wm-portal'
docker compose build --no-cache wm-portal
Write-Host '==> docker compose up -d wm-portal'
docker compose up -d wm-portal
$port = if ($env:ANGULAR_PORT) { $env:ANGULAR_PORT } else { '4200' }
Write-Host ''
Write-Host '=== wm-portal rebuilt ==='
Write-Host "Open:  http://localhost:$port/dashboard"
Write-Host 'Then:  hard refresh (Ctrl+F5) or a private window.'
