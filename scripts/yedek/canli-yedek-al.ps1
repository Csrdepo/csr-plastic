# CSR canli veritabani TAM YEDEK (veri + sema). Canliya HICBIR SEY YAZMAZ, yalniz okur (pg_dump).
# Yontem: C:\CSR\V8D_PAKET\UYGULA.ps1 ile ayni (Docker postgres:17.12 + pooler), migration adimi YOK.
# Sifre her calistirmada sorulur, hicbir yere kaydedilmez.
# Kullanim: powershell -ExecutionPolicy Bypass -File scripts\yedek\canli-yedek-al.ps1 [-Hedef C:\CSR\BACKUPS] [-Kopya D:\CSR-YEDEK]
param(
  [string]$Hedef = 'C:\CSR\BACKUPS',
  [string]$Kopya = ''
)
$ErrorActionPreference = 'Stop'
function Dur($m) { Write-Host "HATA: $m" -ForegroundColor Red; exit 1 }

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Dur 'Docker Desktop kurulu degil.' }
docker info *> $null
if ($LASTEXITCODE -ne 0) { Dur 'Docker Desktop acik degil. Acip tekrar deneyin.' }
if (-not (Test-Path -LiteralPath $Hedef)) { New-Item -ItemType Directory -Path $Hedef | Out-Null }
$Hedef = (Resolve-Path -LiteralPath $Hedef).Path

$dbHost = 'aws-1-ap-southeast-2.pooler.supabase.com'
$dbUser = 'postgres.wymaxpdjzmdohjyqsqkj'
$ad = 'CSR_FULL_' + (Get-Date -Format 'yyyyMMdd_HHmmss') + '.dump'
$dosya = Join-Path $Hedef $ad

$eskiSifre = [Environment]::GetEnvironmentVariable('PGPASSWORD', 'Process')
$eskiSsl = [Environment]::GetEnvironmentVariable('PGSSLMODE', 'Process')
$gizli = Read-Host 'Supabase veritabani sifresi' -AsSecureString
try {
  $env:PGPASSWORD = (New-Object System.Net.NetworkCredential('', $gizli)).Password
  $env:PGSSLMODE = 'require'
  Write-Host "Yedek aliniyor: $ad (1-3 dakika surebilir)..." -ForegroundColor Cyan
  docker run --rm -e PGPASSWORD -e PGSSLMODE -v "${Hedef}:/backup" postgres:17.12 pg_dump --host=$dbHost --port=5432 --username=$dbUser --dbname=postgres --no-password --format=custom --file="/backup/$ad"
  if ($LASTEXITCODE -ne 0) { if (Test-Path -LiteralPath $dosya) { Remove-Item -LiteralPath $dosya }; Dur 'pg_dump basarisiz (sifre veya baglanti). Bos dosya birakilmadi.' }
} finally {
  [Environment]::SetEnvironmentVariable('PGPASSWORD', $eskiSifre, 'Process')
  [Environment]::SetEnvironmentVariable('PGSSLMODE', $eskiSsl, 'Process')
  $gizli.Dispose()
}

if (-not (Test-Path -LiteralPath $dosya)) { Dur 'Yedek dosyasi olusmadi.' }
$mb = [math]::Round((Get-Item -LiteralPath $dosya).Length / 1MB, 1)
if ($mb -lt 1) { Dur "Yedek cok kucuk ($mb MB). Bozuk olabilir, kullanmayin." }

$liste = docker run --rm -v "${Hedef}:/backup:ro" postgres:17.12 pg_restore -l "/backup/$ad"
if ($LASTEXITCODE -ne 0) { Dur 'Yedek dosyasi okunamadi (bozuk).' }
$veri = @($liste | Select-String 'TABLE DATA').Count
$fonk = @($liste | Select-String ' FUNCTION ').Count
if ($veri -lt 50) { Dur "Yedekte beklenenden az tablo verisi var ($veri). Kontrol edin." }

if ($Kopya) {
  if (-not (Test-Path -LiteralPath $Kopya)) { New-Item -ItemType Directory -Path $Kopya | Out-Null }
  Copy-Item -LiteralPath $dosya -Destination $Kopya
  Write-Host "Ikinci kopya: $(Join-Path $Kopya $ad)" -ForegroundColor Green
}
Write-Host "CSR_YEDEK_OK | $dosya | $mb MB | tablo verisi: $veri | fonksiyon: $fonk" -ForegroundColor Green
