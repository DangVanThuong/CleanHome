param(
  [ValidateSet('all', 'backend', 'apps')]
  [string]$Target = 'all'
)

$ErrorActionPreference = 'Stop'
$RootDir = Split-Path -Parent $PSScriptRoot
Set-Location $RootDir

$Failed = $false

if ($Target -eq 'all' -or $Target -eq 'backend') {
  & node scripts/check-health.mjs
  if ($LASTEXITCODE -ne 0) {
    $Failed = $true
  }
}

if ($Target -eq 'all' -or $Target -eq 'apps') {
  Write-Host "`nChecking CleanHome 2.0 Frontend Applications..." -ForegroundColor Cyan
  $Apps = @(
    @{ Name = 'customer-app (3001)'; Url = 'http://localhost:3001/login' },
    @{ Name = 'staff-app (3002)';    Url = 'http://localhost:3002/login' },
    @{ Name = 'admin-app (3003)';    Url = 'http://localhost:3003/login' }
  )

  foreach ($app in $Apps) {
    try {
      $res = Invoke-WebRequest -Uri $app.Url -Method GET -TimeoutSec 5 -UseBasicParsing
      if ($res.StatusCode -ge 200 -and $res.StatusCode -lt 400) {
        Write-Host ("[PASS] {0,-26} -> HTTP {1}" -f $app.Name, $res.StatusCode) -ForegroundColor Green
      } else {
        Write-Host ("[FAIL] {0,-26} -> HTTP {1}" -f $app.Name, $res.StatusCode) -ForegroundColor Red
        $Failed = $true
      }
    } catch {
      Write-Host ("[DOWN] {0,-26} -> {1} ({2})" -f $app.Name, $app.Url, $_.Exception.Message) -ForegroundColor Red
      $Failed = $true
    }
  }
}

if ($Failed) {
  exit 1
}
exit 0
