#!/usr/bin/env pwsh
param(
  [Parameter(Mandatory=$true)][string]$DatabaseUrl,
  [Parameter(Mandatory=$true)][string]$BackupFile
)
$ErrorActionPreference = "Stop"
if (-not (Test-Path $BackupFile)) { throw "Backup file not found: $BackupFile" }
# SAFETY: use a dedicated test database only. Never restore into production.
psql "$DatabaseUrl" -v ON_ERROR_STOP=1 -f "$BackupFile"
if ($LASTEXITCODE -ne 0) { throw "psql restore failed with exit code $LASTEXITCODE" }
Write-Host "Restore completed into: $DatabaseUrl"
