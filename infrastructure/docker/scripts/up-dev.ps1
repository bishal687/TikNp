param(
  [switch]$Monitoring
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Push-Location $root
try {
  if ($Monitoring) {
    docker compose -f infrastructure/docker-compose.yml -f infrastructure/docker-compose.monitoring.yml --env-file infrastructure/.env.example up -d --build
  } else {
    docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example up -d --build
  }
} finally { Pop-Location }
