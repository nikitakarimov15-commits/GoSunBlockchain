# Start own API + Supabase (api-server). Configure api-server/.env first.
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..\api-server")
if (-not (Test-Path ".\node_modules")) { npm install }
node .\server.mjs
