# Preserved compatibility entry point for the original setup-test-accounts.ps1.
# The unsafe generated/password-printing implementation has been replaced in place.
# This wrapper always requires environment-only credentials and delegates to the
# hardened setup script. It never supplies defaults, attempts login, or prints values.
$ErrorActionPreference = 'Stop'
$secureSetup = Join-Path -Path $PSScriptRoot -ChildPath 'setup-test-accounts-secure.ps1'
if (-not (Test-Path -LiteralPath $secureSetup -PathType Leaf)) {
    Write-Host 'ABORT: Secure account setup script is missing.'
    exit 1
}
& $secureSetup -UseEnvironment
exit $LASTEXITCODE
