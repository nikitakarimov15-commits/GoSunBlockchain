# Adds two lines to Windows hosts so gosunblockchain.com -> 127.0.0.1
#
# MUST run as Administrator (right-click PowerShell -> Run as administrator).
# Can run from any folder:
#   powershell -ExecutionPolicy Bypass -File "C:\Users\User\Desktop\GoSunBlockchain\proxy\add-hosts.ps1"

$ErrorActionPreference = "Stop"

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
    [Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "ERROR: Run PowerShell as Administrator, then run this script again." -ForegroundColor Red
    Write-Host "  Right-click PowerShell -> Run as administrator" -ForegroundColor Yellow
    exit 1
}

$hostsPath = "$env:SystemRoot\System32\drivers\etc\hosts"
$lines = @(
    "",
    "# GoSunBlockchain local proxy (Caddy)",
    "127.0.0.1 gosunblockchain.com",
    "127.0.0.1 api.gosunblockchain.com"
)

$existing = Get-Content $hostsPath -Raw
if ($existing -match "gosunblockchain\.com") {
    Write-Host "hosts already contains gosunblockchain.com — nothing to do."
    exit 0
}

try {
    Add-Content -Path $hostsPath -Value ($lines -join "`r`n") -Encoding ascii
} catch {
    Write-Host "ERROR: Could not write hosts file: $_" -ForegroundColor Red
    exit 1
}
Write-Host "OK: Added gosunblockchain.com and api.gosunblockchain.com to hosts."
