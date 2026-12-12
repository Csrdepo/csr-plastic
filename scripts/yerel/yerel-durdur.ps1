# YEREL MOD'u durdurur. Veriler korunur; bir dahaki 'npm run yerel' kaldigi yerden devam eder.
$Kok = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
npx --yes supabase stop --workdir (Join-Path $Kok '.yerel-supabase')
$env = Join-Path $Kok '.env.development.local'
if (Test-Path $env) { Remove-Item $env; Write-Host 'Yerel ayar kaldirildi (.env.development.local). Uygulama artik .env.local ayarini kullanir.' }
