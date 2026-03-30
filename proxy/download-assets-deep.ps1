# Scan every file under gosunblockchain.com/assets/*.js for /assets/... and assets/... refs; download missing from live site.
$ErrorActionPreference = "Continue"
$base = "https://gosunblockchain.com"
$root = Join-Path $PSScriptRoot "..\GoSunBlockChain\gosunblockchain.com"
$assetsDir = Join-Path $root "assets"
$pattern = '(?:/assets/|assets/)([a-zA-Z0-9_.@-]+\.(?:js|mjs|css|png|webp|jpg|jpeg|gif|svg|woff2?))'

$refs = New-Object System.Collections.Generic.HashSet[string]
Get-ChildItem -Path $assetsDir -Filter "*.js" -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
    $t = Get-Content -Raw -LiteralPath $_.FullName
    [regex]::Matches($t, $pattern) | ForEach-Object { [void]$refs.Add($_.Groups[1].Value) }
}
# Main bundle + html
foreach ($extra in @("assets\index-fbfb58ce.js", "index.html")) {
    $p = Join-Path $root ($extra -replace '\\','/')
    if (Test-Path $p) {
        $t = Get-Content -Raw -LiteralPath $p
        [regex]::Matches($t, $pattern) | ForEach-Object { [void]$refs.Add($_.Groups[1].Value) }
    }
}

Write-Host "Unique file refs:" $refs.Count
$down = 0; $skip = 0; $fail = 0
foreach ($name in ($refs | Sort-Object)) {
    $dest = Join-Path $assetsDir $name
    if (Test-Path $dest) { $skip++; continue }
    $url = "$base/assets/$name"
    try {
        Invoke-WebRequest -Uri $url -OutFile $dest -UseBasicParsing -TimeoutSec 90
        Write-Host "OK $name"
        $down++
    } catch {
        Write-Warning "FAIL $name"
        $fail++
    }
}
Write-Host "Downloaded: $down  Skipped: $skip  Failed: $fail"
