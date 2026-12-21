param(
  [ValidateSet('all', 'backend', 'apps')]
  [string]$Target = 'all',
  [switch]$KeepAlive
)

$ErrorActionPreference = 'Stop'
$RootDir = Split-Path -Parent $PSScriptRoot
Set-Location $RootDir

$PidDir = Join-Path $RootDir 'pids'
$LogDir = Join-Path $RootDir 'logs'
$PidFile = Join-Path $PidDir 'cleanhome-pids.json'

if (-not (Test-Path $PidDir)) { New-Item -ItemType Directory -Path $PidDir | Out-Null }
if (-not (Test-Path $LogDir)) { New-Item -ItemType Directory -Path $LogDir | Out-Null }

Write-Host "1. Verifying .env configuration..." -ForegroundColor Cyan
& npm.cmd run verify:env
if ($LASTEXITCODE -ne 0) {
  throw "Environment verification failed. Please check your .env file."
}

$NextBin = Join-Path $RootDir 'node_modules\next\dist\bin\next'

$BackendServices = @(
  @{ Name = 'auth-service';      Port = 4001; Cwd = $RootDir; Args = 'backend\services\auth-service\dist\index.js';      CheckPath = 'backend\services\auth-service\dist\index.js' },
  @{ Name = 'user-service';      Port = 4002; Cwd = $RootDir; Args = 'backend\services\user-service\dist\index.js';      CheckPath = 'backend\services\user-service\dist\index.js' },
  @{ Name = 'catalog-service';   Port = 4003; Cwd = $RootDir; Args = 'backend\services\catalog-service\dist\index.js';   CheckPath = 'backend\services\catalog-service\dist\index.js' },
  @{ Name = 'product-service';   Port = 4004; Cwd = $RootDir; Args = 'backend\services\product-service\dist\index.js';   CheckPath = 'backend\services\product-service\dist\index.js' },
  @{ Name = 'order-service';     Port = 4005; Cwd = $RootDir; Args = 'backend\services\order-service\dist\index.js';     CheckPath = 'backend\services\order-service\dist\index.js' },
  @{ Name = 'staff-service';     Port = 4006; Cwd = $RootDir; Args = 'backend\services\staff-service\dist\index.js';     CheckPath = 'backend\services\staff-service\dist\index.js' },
  @{ Name = 'inventory-service'; Port = 4007; Cwd = $RootDir; Args = 'backend\services\inventory-service\dist\index.js'; CheckPath = 'backend\services\inventory-service\dist\index.js' },
  @{ Name = 'payment-service';   Port = 4008; Cwd = $RootDir; Args = 'backend\services\payment-service\dist\index.js';   CheckPath = 'backend\services\payment-service\dist\index.js' },
  @{ Name = 'api-gateway';       Port = 4000; Cwd = $RootDir; Args = 'backend\api-gateway\dist\index.js';                CheckPath = 'backend\api-gateway\dist\index.js' }
)

$FrontendApps = @(
  @{ Name = 'customer-app'; Port = 3001; Cwd = (Join-Path $RootDir 'apps\customer'); Args = "`"$NextBin`" start -p 3001"; CheckPath = 'apps\customer\.next\BUILD_ID' },
  @{ Name = 'staff-app';    Port = 3002; Cwd = (Join-Path $RootDir 'apps\staff');    Args = "`"$NextBin`" start -p 3002"; CheckPath = 'apps\staff\.next\BUILD_ID' },
  @{ Name = 'admin-app';    Port = 3003; Cwd = (Join-Path $RootDir 'apps\admin');    Args = "`"$NextBin`" start -p 3003"; CheckPath = 'apps\admin\.next\BUILD_ID' }
)

$Selected = @()
if ($Target -eq 'backend') { $Selected = $BackendServices }
elseif ($Target -eq 'apps') { $Selected = $FrontendApps }
else { $Selected = $BackendServices + $FrontendApps }

Write-Host "2. Checking port availability..." -ForegroundColor Cyan
$Occupied = @()
foreach ($svc in $Selected) {
  $conn = Get-NetTCPConnection -LocalPort $svc.Port -State Listen -ErrorAction SilentlyContinue
  if ($conn) {
    $Occupied += "$($svc.Name) (port $($svc.Port), PID $($conn[0].OwningProcess))"
  }
}
if ($Occupied.Count -gt 0) {
  Write-Host "[ERROR] Cannot start CleanHome 2.0 because the following ports are already in use:" -ForegroundColor Red
  foreach ($item in $Occupied) { Write-Host "  - $item" -ForegroundColor Red }
  exit 1
}

foreach ($svc in $Selected) {
  $targetFile = Join-Path $RootDir $svc.CheckPath
  if (-not (Test-Path $targetFile)) {
    Write-Host "Missing build output ($($svc.CheckPath)). Running 'npm run build'..." -ForegroundColor Cyan
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw "Build failed." }
    break
  }
}

Write-Host "3. Starting CleanHome 2.0 processes ($Target)..." -ForegroundColor Cyan
$Started = @()
foreach ($svc in $Selected) {
  $outLog = Join-Path $LogDir "$($svc.Name).out.log"
  $errLog = Join-Path $LogDir "$($svc.Name).err.log"
  $proc = Start-Process -FilePath 'node.exe' `
    -ArgumentList $svc.Args `
    -WorkingDirectory $svc.Cwd `
    -WindowStyle Hidden `
    -RedirectStandardOutput $outLog `
    -RedirectStandardError $errLog `
    -PassThru

  $Started += [PSCustomObject]@{
    name = $svc.Name
    port = $svc.Port
    pid = $proc.Id
    startedAt = (Get-Date).ToString('o')
  }
  Write-Host "  -> Started $($svc.Name) on port $($svc.Port) (PID $($proc.Id))"
}

$Started | ConvertTo-Json -Depth 3 | Set-Content -Path $PidFile -Encoding UTF8

Write-Host "4. Waiting for services to listen on ports..." -ForegroundColor Cyan
$Deadline = (Get-Date).AddSeconds(90)
foreach ($svc in $Selected) {
  $ready = $false
  while ((Get-Date) -lt $Deadline) {
    $conn = Get-NetTCPConnection -LocalPort $svc.Port -State Listen -ErrorAction SilentlyContinue
    if ($conn) {
      $ready = $true
      break
    }
    Start-Sleep -Milliseconds 400
  }
  if (-not $ready) {
    Write-Host "[ERROR] $($svc.Name) failed to listen on port $($svc.Port). Check logs/$($svc.Name).err.log" -ForegroundColor Red
    exit 1
  }
}

Write-Host "5. Running runtime health checks..." -ForegroundColor Cyan
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'health-check.ps1') -Target $Target
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

Write-Host "`nCleanHome 2.0 ($Target) is UP and HEALTHY!" -ForegroundColor Green
if ($KeepAlive) {
  Write-Host "KeepAlive mode enabled. Holding supervisor process open..." -ForegroundColor Cyan
  while ($true) {
    Start-Sleep -Seconds 5
  }
}
exit 0
