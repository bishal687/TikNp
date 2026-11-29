#!/usr/bin/env pwsh
param(
  [string]$DatabaseUrl = $env:DATABASE_URL,
  [string]$OutputDir = "backups/postgres",
  [string]$Label = "manual"
)
$ErrorActionPreference = "Stop"
if (-not $DatabaseUrl) { throw "DATABASE_URL is required (non-production/test context recommended)." }
New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$ts = Get-Date -Format "yyyyMMdd-HHmmss"
$file = Join-Path $OutputDir "tiknp-$Label-$ts.sql"
# Requires pg_dump installed and accessible. Do not run against production without approval.
pg_dump --dbname="$DatabaseUrl" --no-owner --no-privileges --format=plain --file="$file"
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed with exit code $LASTEXITCODE" }
Write-Host "Backup created: $file"
