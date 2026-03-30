# Run from anywhere:  .\mkcert-certs.ps1
# Creates proxy\certs\cert.pem and key.pem (overwrites if present).

$ErrorActionPreference = "Stop"
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")

$certDir = Join-Path $PSScriptRoot "certs"
New-Item -ItemType Directory -Force -Path $certDir | Out-Null
Set-Location $certDir

Write-Host "Working directory: $certDir"
& mkcert -cert-file cert.pem -key-file key.pem localhost 127.0.0.1 ::1 api.localhost gosunblockchain.com api.gosunblockchain.com
if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne $null) { exit $LASTEXITCODE }
Write-Host "Done. Next (Admin once):  powershell -ExecutionPolicy Bypass -File `"$PSScriptRoot\add-hosts.ps1`""
