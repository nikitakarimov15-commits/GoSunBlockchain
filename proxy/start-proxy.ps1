$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here

if (-not (Get-Command caddy -ErrorAction SilentlyContinue)) {
    Write-Error "Caddy is not on PATH. Install from https://caddyserver.com/docs/install#windows"
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Error "Node.js is required for sim-proxy.mjs (simulated balances). Install from https://nodejs.org"
}

$cert = Join-Path $here "certs\cert.pem"
$key  = Join-Path $here "certs\key.pem"
if (-not (Test-Path $cert) -or -not (Test-Path $key)) {
    Write-Error "Missing $cert or $key. Follow proxy\SETUP.txt (mkcert step)."
}

Write-Host "Starting sim-proxy (API overlay) on http://127.0.0.1:8790 ..."
$sim = Start-Process -FilePath "node" -ArgumentList "sim-proxy.mjs" -WorkingDirectory $here -PassThru -WindowStyle Hidden
Start-Sleep -Milliseconds 800

Write-Host "Starting Caddy from $here ..."
Write-Host "Open: https://localhost:8443/"
Write-Host "Simulated balances: edit sim-funds-config.json (enabled / simulate_balance). See SIM-FUNDS.txt"
Write-Host "Ctrl+C stops Caddy; then stopping sim-proxy (PID $($sim.Id))..."
try {
    & caddy run --config (Join-Path $here "Caddyfile")
} finally {
    Stop-Process -Id $sim.Id -Force -ErrorAction SilentlyContinue
    Write-Host "sim-proxy stopped."
}
