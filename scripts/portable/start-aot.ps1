$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$node = Join-Path $root 'node\node.exe'
$mariaBin = Join-Path $root 'mariadb\bin'
$maria = Join-Path $mariaBin 'mariadbd.exe'
$mariaAdmin = Join-Path $mariaBin 'mariadb-admin.exe'
$mariaInstall = Join-Path $mariaBin 'mariadb-install-db.exe'
$mariaClient = Join-Path $mariaBin 'mariadb.exe'
$dbData = Join-Path $root 'database\data'
$dbConfig = Join-Path $root 'database\my.ini'
$bootstrap = Join-Path $root 'database\bootstrap.sql'
$runtime = Join-Path $root 'runtime'
$logDir = Join-Path $runtime 'logs'
$databaseName = if ($env:AOT_DATABASE_NAME) { $env:AOT_DATABASE_NAME } else { 'aot_portable' }
$dbPort = if ($env:AOT_DB_PORT) { [int]$env:AOT_DB_PORT } else { 3307 }
$apiPort = if ($env:AOT_API_PORT) { [int]$env:AOT_API_PORT } else { 3000 }
$frontendPort = if ($env:AOT_FRONTEND_PORT) { [int]$env:AOT_FRONTEND_PORT } else { 5173 }

New-Item -ItemType Directory -Force -Path $dbData, $runtime, $logDir | Out-Null
if (-not (Test-Path (Join-Path $dbData 'mysql'))) {
  & $mariaInstall --datadir=$dbData --password= --port=$dbPort --default-user
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo inicializar MariaDB portable.' }
}
$dbPidFile = Join-Path $runtime 'mariadb.pid'
if (-not (Test-Path $dbPidFile)) {
  $dbProcess = Start-Process -FilePath $maria -ArgumentList "--defaults-file=$dbConfig", "--datadir=$dbData", "--port=$dbPort", '--bind-address=127.0.0.1', '--console' -WorkingDirectory $root -RedirectStandardOutput (Join-Path $logDir 'mariadb.out.log') -RedirectStandardError (Join-Path $logDir 'mariadb.err.log') -PassThru
  Set-Content -LiteralPath $dbPidFile -Value $dbProcess.Id -Encoding ASCII
}
$ready = $false
for ($attempt = 0; $attempt -lt 40; $attempt++) {
  $startupErrorAction = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  $adminOutput = & $mariaAdmin --protocol=tcp --host=127.0.0.1 --port=$dbPort --user=root --password= ping 2>&1
  $adminExitCode = $LASTEXITCODE
  $ErrorActionPreference = $startupErrorAction
  if ($adminExitCode -eq 0) { $ready = $true; break }
  Start-Sleep -Milliseconds 500
}
if (-not $ready) { throw 'MariaDB portable no respondió. Revise runtime/logs/mariadb.err.log.' }

& $mariaClient --protocol=tcp --host=127.0.0.1 --port=$dbPort --user=root --password= -e "CREATE DATABASE IF NOT EXISTS $databaseName CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear la base AOT portable.' }
$marker = Join-Path $runtime 'database-initialized.marker'
if (-not (Test-Path $marker)) {
  Get-Content -LiteralPath $bootstrap -Raw | & $mariaClient --protocol=tcp --host=127.0.0.1 --port=$dbPort --user=root --password= $databaseName
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo cargar la base inicial de AOT.' }
  Set-Content -LiteralPath $marker -Value (Get-Date -Format o) -Encoding ASCII
}

$env:DATABASE_URL = "mysql://root@127.0.0.1:$dbPort/$databaseName"
$env:NODE_ENV = 'production'
$env:PORT = "$apiPort"
$env:HOST = '127.0.0.1'
$env:FRONTEND_ORIGIN = "http://127.0.0.1:$frontendPort"
$env:JWT_ACCESS_SECRET = 'AOT-Portable-Access-Change-Before-Network-Use-2026'
$env:JWT_REFRESH_SECRET = 'AOT-Portable-Refresh-Change-Before-Network-Use-2026'
$env:AOT_FRONTEND_DIR = Join-Path $root 'frontend'
$env:AOT_FRONTEND_PORT = "$frontendPort"

$backendPidFile = Join-Path $runtime 'backend.pid'
if (-not (Test-Path $backendPidFile)) {
  $backend = Start-Process -FilePath $node -ArgumentList (Join-Path $root 'backend\dist\main.js') -WorkingDirectory $root -RedirectStandardOutput (Join-Path $logDir 'backend.out.log') -RedirectStandardError (Join-Path $logDir 'backend.err.log') -PassThru
  Set-Content -LiteralPath $backendPidFile -Value $backend.Id -Encoding ASCII
}
$frontendPidFile = Join-Path $runtime 'frontend.pid'
if (-not (Test-Path $frontendPidFile)) {
  $frontend = Start-Process -FilePath $node -ArgumentList (Join-Path $root 'scripts\static-server.cjs') -WorkingDirectory $root -RedirectStandardOutput (Join-Path $logDir 'frontend.out.log') -RedirectStandardError (Join-Path $logDir 'frontend.err.log') -PassThru
  Set-Content -LiteralPath $frontendPidFile -Value $frontend.Id -Encoding ASCII
}
Start-Sleep -Seconds 2
if ($env:AOT_AUTO_OPEN -ne 'false') { Start-Process "http://127.0.0.1:$frontendPort/login" }
Write-Host "Rapitrans OT está disponible en http://127.0.0.1:$frontendPort/login"
