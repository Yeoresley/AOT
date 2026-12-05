$ErrorActionPreference = 'SilentlyContinue'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$runtime = Join-Path $root 'runtime'
foreach ($name in @('frontend', 'backend', 'mariadb')) {
  $file = Join-Path $runtime "$name.pid"
  if (Test-Path $file) {
    $processId = [int](Get-Content -LiteralPath $file -Raw)
    Stop-Process -Id $processId -Force
    Remove-Item -LiteralPath $file -Force
  }
}
Write-Host 'Rapitrans OT detenido.'
