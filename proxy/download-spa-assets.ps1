# Downloads all asset files referenced in the main Vite bundle (lazy chunks HTTrack missed).
# Run from repo root or proxy folder. Safe to re-run (skips existing same-size files).

$ErrorActionPreference = "Stop"
$base = "https://gosunblockchain.com"
$bundle = Join-Path $PSScriptRoot "..\GoSunBlockChain\gosunblockchain.com\assets\index-fbfb58ce.js"
$outDir = Join-Path $PSScriptRoot "..\GoSunBlockChain\gosunblockchain.com\assets"

if (-not (Test-Path $bundle)) {
    Write-Error "Bundle not found: $bundle"
}

$text = Get-Content -Raw -LiteralPath $bundle
# e.g. assets/foo-bar.js and odd names like _...error_-hash.js
$a = [regex]::Matches($text, 'assets/[^"''\s<>]+\.(?:js|mjs|css|png|webp|jpg|jpeg|gif|svg|woff2?)') | ForEach-Object { $_.Value }
# dynamic import("./chunk.js") not always duplicated as assets/...
$b = [regex]::Matches($text, 'import\("\./([^"]+\.(?:js|mjs|css))"\)') | ForEach-Object { "assets/$($_.Groups[1].Value)" }
$names = ($a + $b) | Sort-Object -Unique

Write-Host "Found $($names.Count) unique asset references."
$ok = 0; $fail = 0
foreach ($rel in $names) {
    $url = "$base/$rel" -replace '\\', '/'
    $dest = Join-Path $outDir ($rel -replace '^assets/', '')
    if (Test-Path $dest) { $ok++; continue }
    try {
        $dir = Split-Path $dest -Parent
        if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
        Invoke-WebRequest -Uri $url -OutFile $dest -UseBasicParsing -TimeoutSec 120
        Write-Host "OK $rel"
        $ok++
    } catch {
        Write-Warning "FAIL $url - $($_.Exception.Message)"
        $fail++
    }
}
Write-Host ('Done. OK: ' + $ok + ' Fail: ' + $fail + ' -> ' + $outDir)
