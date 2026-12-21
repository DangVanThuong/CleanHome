$ErrorActionPreference = 'Continue'
$RootDir = Split-Path -Parent $PSScriptRoot
$PidFile = Join-Path $RootDir 'pids\cleanhome-pids.json'

if (-not (Test-Path $PidFile)) {
  Write-Host "No pids/cleanhome-pids.json found. Nothing to stop." -ForegroundColor Yellow
  exit 0
}

$Entries = Get-Content -Path $PidFile -Raw | ConvertFrom-Json
if ($Entries -isnot [System.Array]) {
  $Entries = @($Entries)
}

Write-Host "Stopping CleanHome 2.0 tracked processes..." -ForegroundColor Cyan
foreach ($entry in $Entries) {
  $procId = [int]$entry.pid
  $exists = Get-Process -Id $procId -ErrorAction SilentlyContinue
  if ($exists) {
    Write-Host "  -> Stopping $($entry.name) (PID $procId, port $($entry.port))..."
    & taskkill.exe /PID $procId /T /F *> $null
  } else {
    Write-Host "  -> $($entry.name) (PID $procId) already exited."
  }
}

Remove-Item -Path $PidFile -Force -ErrorAction SilentlyContinue
Write-Host "All tracked CleanHome 2.0 processes stopped cleanly." -ForegroundColor Green
