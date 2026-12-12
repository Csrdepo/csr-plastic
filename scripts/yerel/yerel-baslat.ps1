# CSR Plastic - YEREL MOD
# Docker Desktop icinde tam bir Supabase baslatir, production semasini (veri olmadan)
# ve migration'lari yukler, test kullanicilarini olusturur, uygulamayi acar.
# Canli veya DEV Supabase projesine DOKUNMAZ: her sey bu bilgisayarda calisir.
#
# Kullanim (proje klasorunde):  npm run yerel
# Durdurma:                     npm run yerel:durdur
# Sifirdan kurma:               npm run yerel:sifirla

param([switch]$Sifirla)
# 'Continue': Windows PowerShell 5.1, 'Stop' ile npx/docker'in stderr'e yazdigi her bilgi satirini
# hata sayip betigi durduruyor. Her harici komutun sonucu $LASTEXITCODE ile ayrica kontrol ediliyor.
$ErrorActionPreference = 'Continue'
$Kok = (Resolve-Path (Join-Path $PSScriptRoot '..\..') -ErrorAction Stop).Path
$Wd = Join-Path $Kok '.yerel-supabase'
$Db = 'supabase_db_csr-yerel'
$Sema = Join-Path $Kok 'database\CSR_DATABASE_SCHEMA_20261212.sql'
$Sifre = 'Yerel1234!'
Set-Location $Kok

function Adim($m) { Write-Host "`n==> $m" -ForegroundColor Cyan }
function Dur($m) { Write-Host "`nHATA: $m" -ForegroundColor Red; exit 1 }

# Docker icindeki psql ile dosya calistirir (Turkce karakterler bozulmasin diye dosya kopyalanir).
function SqlDosya($dosya, [switch]$HataDevam) {
  docker cp $dosya "${Db}:/tmp/calistir.sql" | Out-Null
  $dur = if ($HataDevam) { '0' } else { '1' }
  $cikti = docker exec $Db psql -U supabase_admin -d postgres -q -X -v ON_ERROR_STOP=$dur -f /tmp/calistir.sql 2>&1
  if (-not $HataDevam -and $LASTEXITCODE -ne 0) { $cikti | Select-Object -Last 15 | Write-Host; Dur "SQL basarisiz: $dosya" }
  return $cikti
}
function SqlDeger($sql) { (docker exec $Db psql -U supabase_admin -d postgres -tAX -c $sql 2>$null | Out-String).Trim() }

Adim 'On kontroller'
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Dur 'Docker Desktop kurulu degil: https://www.docker.com/products/docker-desktop' }
docker info *> $null
if ($LASTEXITCODE -ne 0) { Dur 'Docker Desktop acik degil. Acip tekrar deneyin.' }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Dur 'Node.js kurulu degil: https://nodejs.org' }
if (-not (Test-Path $Sema)) { Dur "Sema dosyasi yok: $Sema`n  Bu dosya guvenlik icin GitHub'da tutulmaz (.gitignore). Handover zip'indeki`n  CSR-PLASTIC\database\CSR_DATABASE_SCHEMA_20261212.sql dosyasini bu klasordeki database\ altina kopyalayin." }

if ($Sifirla) {
  Adim 'Yerel Supabase siliniyor (yalniz bu bilgisayardaki test verisi)'
  npx --yes supabase stop --workdir $Wd --no-backup
}

Adim 'Supabase baslatiliyor (ilk sefer imajlar indirilir, 5-10 dk surebilir)'
npx --yes supabase start --workdir $Wd -x vector,logflare,edge-runtime,imgproxy,supavisor
if ($LASTEXITCODE -ne 0) { Dur ("Supabase baslatilamadi. Yukaridaki hatada 'ports are not available' varsa: PowerShell'i YONETICI olarak acip 'net stop winnat' ve 'net start winnat' calistirin, sonra tekrar deneyin. " + "'no space left' / 'read-only file system' varsa diskte yer acin ve Docker Desktop'i yeniden baslatin.") }

$Durum = @{}
$Ham = @(npx --yes supabase status --workdir $Wd -o env 2>&1 | ForEach-Object { "$_" })
foreach ($Satir in $Ham) {
  if ($Satir -match '^\s*(?:export\s+)?([A-Z_]+)\s*=\s*"?([^"]*)"?\s*$') { $Durum[$Matches[1]] = $Matches[2] }
}
$Api = $Durum['API_URL']
$Anon = if ($Durum['ANON_KEY']) { $Durum['ANON_KEY'] } else { $Durum['PUBLISHABLE_KEY'] }
$Servis = if ($Durum['SERVICE_ROLE_KEY']) { $Durum['SERVICE_ROLE_KEY'] } else { $Durum['SECRET_KEY'] }
if (-not $Api -or -not $Anon -or -not $Servis) {
  # Yerel Supabase'in herkeste ayni olan varsayilan adres ve anahtarlari (yalniz bu bilgisayarda gecerli).
  Write-Host '  supabase status okunamadi; yerel varsayilan adres/anahtarlar kullaniliyor.' -ForegroundColor Yellow
  $Api = 'http://127.0.0.1:54321'
  $Anon = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0'
  $Servis = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU'
}
try { Invoke-RestMethod -ErrorAction Stop -Uri "$Api/auth/v1/health" -Headers @{ apikey = $Anon } | Out-Null }
catch { $Ham | Select-Object -Last 15 | Write-Host; Dur "Yerel Supabase API cevap vermiyor ($Api): $($_.Exception.Message)" }
if ($Api -notmatch '^http://(127\.0\.0\.1|localhost)') { Dur "Beklenmeyen API adresi: $Api" }

if ((SqlDeger "select to_regclass('csr_hammadde.d_qr_cuvallar') is not null") -ne 't') {
  Adim 'Production semasi yukleniyor (veri yok, yalniz tablolar/fonksiyonlar)'
  $c = SqlDosya $Sema -HataDevam
  $hatalar = @($c | Where-Object { $_ -match 'ERROR' })
  if ($hatalar.Count -gt 0) { $hatalar | Select-Object -First 10 | Write-Host -ForegroundColor Yellow; Write-Host "Sema yuklemesinde $($hatalar.Count) hata (yukarida ilk 10)." -ForegroundColor Yellow }
  if ((SqlDeger "select to_regclass('csr_hammadde.d_qr_cuvallar') is not null") -ne 't') { Dur 'Sema yuklenemedi.' }
}

Adim 'V8E migrationlari uygulaniyor (tekrar calistirmak guvenli)'
SqlDosya (Join-Path $Kok 'supabase\migrations\20261212150000_csr_v8e0_qr_cuval_sema.sql') | Out-Null
SqlDosya (Join-Path $Kok 'supabase\migrations\20261212160000_csr_v8e1_qr_cuval_akis.sql') | Out-Null

Adim 'Test kullanicilari'
# depo kullanicisi icin sabit UUID: csr_14b6b_bigbag_guard bolge yazmayi bu listedeki kimliklerle sinirliyor.
$Kullanicilar = @(
  @{ email = 'operator@yerel.test' }, @{ email = 'operator2@yerel.test' }, @{ email = 'amir@yerel.test' },
  @{ email = 'depo@yerel.test'; id = 'f64098e8-ab1a-4500-9b50-e867b80567ea' }, @{ email = 'sahip@yerel.test' }
)
$Basliklar = @{ apikey = $Servis; Authorization = "Bearer $Servis" }
foreach ($k in $Kullanicilar) {
  # Bu kimlik canlidan aktarilan gercek bir kullaniciya ait olabilir (orn. canlidan-kullanici-aktar.sql): tekrar olusturma.
  if ($k.id -and (SqlDeger "select count(*) from auth.users where id='$($k.id)'") -eq '1') { Write-Host "  zaten var:   $($k.id) (canlidan aktarilan kullanici)"; continue }
  $govde = @{ email = $k.email; password = $Sifre; email_confirm = $true }
  if ($k.id) { $govde.id = $k.id }
  try {
    Invoke-RestMethod -ErrorAction Stop -Method Post -Uri "$Api/auth/v1/admin/users" -Headers $Basliklar -ContentType 'application/json' -Body ($govde | ConvertTo-Json) | Out-Null
    Write-Host "  olusturuldu: $($k.email)"
  } catch {
    $kod = $_.Exception.Response.StatusCode.value__
    if ($kod -eq 422 -or $kod -eq 409) { Write-Host "  zaten var:   $($k.email)" } else { Dur "Kullanici olusturulamadi ($($k.email)): $($_.Exception.Message)" }
  }
}
SqlDosya (Join-Path $PSScriptRoot 'yerel-seed.sql') | Out-Null
if ((SqlDeger "select count(*) from auth.users where id='f64098e8-ab1a-4500-9b50-e867b80567ea'") -ne '1') {
  Write-Host '  UYARI: depo kullanicisi beklenen kimlikle olusmadi; depo teslimde bolge yazamayabilir.' -ForegroundColor Yellow
}

Adim 'Uygulama ayari (.env.development.local; .env.local dosyaniza dokunulmaz)'
@(
  '# YEREL MOD - scripts/yerel/yerel-baslat.ps1 tarafindan yazildi. Silinirse uygulama .env.local ayarina doner.'
  "VITE_SUPABASE_URL=$Api"
  "VITE_SUPABASE_ANON_KEY=$Anon"
  'VITE_CSR_QR_CUVAL=1'
) | Set-Content -Encoding utf8 (Join-Path $Kok '.env.development.local')

if (-not (Test-Path (Join-Path $Kok 'node_modules'))) { Adim 'npm install'; npm.cmd install; if ($LASTEXITCODE -ne 0) { Dur 'npm install basarisiz' } }

Write-Host "`n================ YEREL MOD HAZIR ================" -ForegroundColor Green
Write-Host " Uygulama : http://localhost:5173"
Write-Host " Veritabani paneli (Studio): http://127.0.0.1:54323"
Write-Host " Sifre (hepsi): $Sifre"
Write-Host "   operator@yerel.test   operator2@yerel.test   (uretim operatoru)"
Write-Host "   amir@yerel.test       (vardiya amiri: QR uret, onayla)"
Write-Host "   depo@yerel.test       (depo: teslim al, bolge ver)"
Write-Host "   sahip@yerel.test      (sistem sahibi)"
Write-Host " Vardiya yerel olarak 23 saat acik; ertesi gun 'npm run yerel' ile tazelenir."
Write-Host " Durdurmak: Ctrl+C, sonra 'npm run yerel:durdur'"
Write-Host "=================================================`n" -ForegroundColor Green
npm.cmd run dev
