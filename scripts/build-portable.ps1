param(
  [string]$OutputRoot = '',
  [string]$SourceDatabase = 'aot_clean',
  [int]$SourcePort = 3307,
  [string]$SourcePassword = 'root'
)

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$deliverables = if ($OutputRoot) { $OutputRoot } else { Join-Path (Split-Path $repo -Parent) 'deliverables' }
$release = Join-Path $deliverables "AOT_Portable_$stamp"
$backup = Join-Path (Join-Path (Split-Path $repo -Parent) 'backups') "AOT_Backup_$stamp"
$mariaHome = 'C:\Program Files\MariaDB 12.3'
$mariaBin = Join-Path $mariaHome 'bin'
$mysql = Join-Path $mariaBin 'mariadb.exe'
$dump = Join-Path $mariaBin 'mariadb-dump.exe'
$nodeSource = (Get-Command node.exe).Source

if (-not (Test-Path (Join-Path $repo 'backend\dist\main.js'))) { throw 'Falta backend/dist. Ejecute primero npm run build en backend.' }
if (-not (Test-Path (Join-Path $repo 'frontend\dist\index.html'))) { throw 'Falta frontend/dist. Ejecute primero npm run build en frontend.' }
if (-not (Test-Path $mariaHome)) { throw "No se encontró MariaDB portable de referencia en $mariaHome." }

New-Item -ItemType Directory -Force -Path $deliverables, $backup, $release, (Join-Path $release 'database'), (Join-Path $release 'runtime\logs'), (Join-Path $release 'scripts'), (Join-Path $release 'node'), (Join-Path $release 'backend'), (Join-Path $release 'frontend') | Out-Null

# Backup del código versionado y de la base local actual.
$sourceZip = Join-Path $backup 'AOT_source.zip'
$sourceDump = Join-Path $backup "$SourceDatabase.sql"
git -C $repo archive --format=zip --output=$sourceZip HEAD
& $dump --protocol=tcp --host=127.0.0.1 --port=$SourcePort --user=root --password=$SourcePassword --result-file=$sourceDump $SourceDatabase
if ($LASTEXITCODE -ne 0) { throw "No se pudo exportar la base local $SourceDatabase." }
Set-Content -LiteralPath (Join-Path $backup 'MANIFEST.txt') -Encoding UTF8 -Value @("AOT backup: $stamp", "Commit: $((git -C $repo rev-parse HEAD).Trim())", "Database: $SourceDatabase", "Database port: $SourcePort", 'El backup contiene el código versionado y el dump SQL de la base local.')
Compress-Archive -Path (Join-Path $backup '*') -DestinationPath (Join-Path $deliverables "AOT_Backup_$stamp.zip") -CompressionLevel Optimal

# Crear una base piloto limpia a partir de migraciones y seed.
$buildDatabase = "aot_portable_build_$stamp"
& $mysql --protocol=tcp --host=127.0.0.1 --port=$SourcePort --user=root --password=$SourcePassword -e "CREATE DATABASE $buildDatabase CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
if ($LASTEXITCODE -ne 0) { throw "No se pudo crear la base temporal $buildDatabase." }
try {
  $previousDatabaseUrl = $env:DATABASE_URL
  $env:DATABASE_URL = "mysql://root:$SourcePassword@127.0.0.1:$SourcePort/$buildDatabase"
  Push-Location (Join-Path $repo 'backend')
  npm.cmd run prisma:deploy
  npm.cmd run seed
  Pop-Location
  $bootstrapDump = Join-Path $release 'database\bootstrap.sql'
  & $dump --protocol=tcp --host=127.0.0.1 --port=$SourcePort --user=root --password=$SourcePassword --result-file=$bootstrapDump $buildDatabase
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear el bootstrap SQL del piloto.' }
  if ($previousDatabaseUrl) { $env:DATABASE_URL = $previousDatabaseUrl } else { Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue }
} finally {
  & $mysql --protocol=tcp --host=127.0.0.1 --port=$SourcePort --user=root --password=$SourcePassword -e "DROP DATABASE IF EXISTS $buildDatabase;" | Out-Null
  Pop-Location -ErrorAction SilentlyContinue
}

# Copia del runtime, sin exigir Node, npm o MariaDB instalados en destino.
Copy-Item -LiteralPath $nodeSource -Destination (Join-Path $release 'node\node.exe') -Force
Copy-Item -LiteralPath (Join-Path $repo 'backend\dist') -Destination (Join-Path $release 'backend\dist') -Recurse -Force
Copy-Item -LiteralPath (Join-Path $repo 'backend\package.json') -Destination (Join-Path $release 'backend\package.json') -Force
Copy-Item -LiteralPath (Join-Path $repo 'backend\package-lock.json') -Destination (Join-Path $release 'backend\package-lock.json') -Force
Push-Location (Join-Path $release 'backend')
npm.cmd ci --omit=dev --ignore-scripts --no-audit --no-fund
Pop-Location
Copy-Item -LiteralPath (Join-Path $repo 'backend\node_modules\.prisma') -Destination (Join-Path $release 'backend\node_modules\.prisma') -Recurse -Force
Copy-Item -LiteralPath (Join-Path $repo 'frontend\dist') -Destination (Join-Path $release 'frontend') -Recurse -Force
$portableMariaBin = Join-Path $release 'mariadb\bin'
New-Item -ItemType Directory -Force -Path $portableMariaBin, (Join-Path $release 'mariadb\share') | Out-Null
foreach ($file in @('mariadbd.exe', 'mysqld.exe', 'mariadb.exe', 'mariadb-admin.exe', 'mariadb-install-db.exe', 'server.dll', 'libcurl.dll', 'zlib1.dll', 'concrt140.dll', 'msvcp140.dll', 'msvcp140_1.dll', 'msvcp140_2.dll', 'msvcp140_atomic_wait.dll', 'msvcp140_codecvt_ids.dll', 'vcruntime140.dll', 'vcruntime140_1.dll')) {
  Copy-Item -LiteralPath (Join-Path $mariaBin $file) -Destination (Join-Path $portableMariaBin $file) -Force
}
Copy-Item -LiteralPath (Join-Path $mariaHome 'share') -Destination (Join-Path $release 'mariadb') -Recurse -Force
Copy-Item -LiteralPath (Join-Path $repo 'scripts\portable\static-server.cjs') -Destination (Join-Path $release 'scripts\static-server.cjs') -Force
Copy-Item -LiteralPath (Join-Path $repo 'scripts\portable\start-aot.ps1') -Destination (Join-Path $release 'scripts\start-aot.ps1') -Force
Copy-Item -LiteralPath (Join-Path $repo 'scripts\portable\stop-aot.ps1') -Destination (Join-Path $release 'scripts\stop-aot.ps1') -Force
Copy-Item -LiteralPath (Join-Path $repo 'scripts\portable\Iniciar Rapitrans OT.cmd') -Destination (Join-Path $release 'scripts\Iniciar Rapitrans OT.cmd') -Force
Copy-Item -LiteralPath (Join-Path $repo 'scripts\portable\Detener Rapitrans OT.cmd') -Destination (Join-Path $release 'scripts\Detener Rapitrans OT.cmd') -Force
Copy-Item -LiteralPath (Join-Path $repo 'scripts\portable\README_PORTABLE.md') -Destination (Join-Path $release 'README_PORTABLE.md') -Force
Copy-Item -LiteralPath (Join-Path $repo 'scripts\portable\my.ini') -Destination (Join-Path $release 'database\my.ini') -Force
Set-Content -LiteralPath (Join-Path $release 'VERSION.txt') -Encoding UTF8 -Value @("Rapitrans OT Portable $stamp", "Commit $((git -C $repo rev-parse HEAD).Trim())", 'Node runtime incluido', 'MariaDB runtime incluido', 'Base piloto inicial incluida')

$portableZip = Join-Path $deliverables "AOT_Portable_$stamp.zip"
& tar.exe -a -c -f $portableZip -C $release .
if ($LASTEXITCODE -ne 0) { throw 'No se pudo comprimir el paquete portable.' }
Write-Host "BACKUP=$backup"
Write-Host "BACKUP_ZIP=$(Join-Path $deliverables "AOT_Backup_$stamp.zip")"
Write-Host "PORTABLE=$release"
Write-Host "PORTABLE_ZIP=$portableZip"
