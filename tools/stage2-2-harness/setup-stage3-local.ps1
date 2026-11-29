<#
.SYNOPSIS
Interactive local setup for Stage 3 browser E2E harness credentials.

SECURITY:
- Prompts for credentials interactively; passwords use Read-Host -AsSecureString.
- Converts SecureString to plain text only in-memory for process env vars and
  optional registration/login API calls; plain text variables are cleared in finally.
- Does NOT write credentials to files, logs, evidence, git, or terminal output.
- Does NOT invent default usernames/passwords.
- Does NOT silently retry registration/login.
- Stops on 401/403, network errors, timeouts, 5xx, malformed/unexpected responses.
- Registration only after explicit account-creation confirmation.
- Dot-source in the same PowerShell session that will execute the Stage 3 harness:
    . .\tools\stage2-2-harness\setup-stage3-local.ps1
#>

[CmdletBinding()]
param(
  [string]$ApiBase = 'http://localhost:3001/api/v1',
  [switch]$AllowNonLocalApi
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# Script-level dot-source detection: capture at script scope (not inside a function).
# When dot-sourced, InvocationName is '.'; when run directly, it is the script path/name.
$script:IsDotSourced = ($MyInvocation.InvocationName -eq '.')

function Invoke-SetupFailure([string]$Message) {
  Clear-Stage3CredentialEnv
  Write-Host "[setup] ERROR: $Message" -ForegroundColor Red
  Write-Host "[setup] Credentials were NOT exported. Do not run the Stage 3 harness." -ForegroundColor Yellow
  $global:LASTEXITCODE = 1
  if ($script:IsDotSourced) {
    return
  }
  exit 1
}

function Clear-Stage3CredentialEnv {
  foreach ($name in @('TEST_CREATOR_USERNAME','TEST_CREATOR_PASSWORD','TEST_VIEWER_USERNAME','TEST_VIEWER_PASSWORD')) {
    [Environment]::SetEnvironmentVariable($name, $null, 'Process')
  }
}

function Get-PlainTextFromSecureString([Security.SecureString]$Secure) {
  if ($null -eq $Secure) { return '' }
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secure)
  try {
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  } finally {
    if ($bstr -ne [IntPtr]::Zero) {
      [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
  }
}

function Test-NonEmpty([string]$Value, [string]$Name) {
  if ([string]::IsNullOrWhiteSpace($Value)) { throw "$Name is required." }
}

function Test-LocalApiBase([string]$Uri) {
  try {
    $u = [Uri]$Uri
    $targetHost = $u.Host.ToLowerInvariant().Trim('[',']')
    $allowedHosts = @('localhost','127.0.0.1','::1','0:0:0:0:0:0:0:1','0000:0000:0000:0000:0000:0000:0000:0001')
    return ($allowedHosts -contains $targetHost)
  } catch { return $false }
}

function Redact-SensitiveText([string]$Text) {
  if ([string]::IsNullOrWhiteSpace($Text)) { return $Text }
  $out = $Text -replace '(?i)(password|passwd|secret|token|authorization|cookie|set-cookie|bearer)\s*[:=]\s*[^,\s;]+', '$1=[REDACTED]'
  $out = $out -replace '(?i)([?&](?:token|access_token|refresh_token|jwt)=)[^&\s"''`]+', '$1[REDACTED]'
  $out = $out -replace 'Bearer\s+[A-Za-z0-9\-._~+/]+=*', 'Bearer [REDACTED]'
  if ($out.Length -gt 300) { $out = $out.Substring(0,300) + '...[truncated]' }
  return $out
}

function Get-SafeErrorCategory([Nullable[int]]$StatusCode, [bool]$HasTransportError, [bool]$HasSafeMessage) {
  if ($HasTransportError -and $null -eq $StatusCode) { return 'network_or_timeout' }
  if ($null -eq $StatusCode) { return 'network_or_timeout' }
  $s = [int]$StatusCode
  if ($s -eq 401 -or $s -eq 403) { return 'auth_rejected' }
  if ($s -ge 500) { return 'server_error' }
  if ($s -lt 200 -or $s -ge 300) {
    if (-not $HasSafeMessage) { return 'malformed_or_unexpected' }
    return 'unexpected'
  }
  return 'unexpected'
}

function Invoke-JsonPost([string]$Uri, [hashtable]$Body) {
  # Returns only minimum safe fields: Ok, StatusCode, Category, SafeMessage.
  # Never returns or retains raw response bodies, tokens, cookies, or parsed credential-bearing objects.
  $json = $null
  $resp = $null
  $content = $null
  $stream = $null
  $reader = $null
  $parsed = $null
  try {
    $json = $Body | ConvertTo-Json -Depth 5
    try {
      $resp = Invoke-WebRequest -Uri $Uri -Method Post -ContentType 'application/json' -Body $json -UseBasicParsing -TimeoutSec 30
      $status = [int]$resp.StatusCode
      $content = $resp.Content
      $safeMessage = $null
      try {
        $parsed = $content | ConvertFrom-Json -ErrorAction Stop
        $msg = $parsed.message
        if ($msg -is [System.Array]) { $safeMessage = Redact-SensitiveText (($msg | ForEach-Object { [string]$_ }) -join '; ') }
        elseif ($msg) { $safeMessage = Redact-SensitiveText ([string]$msg) }
      } catch { $safeMessage = $null }
      $ok = ($status -ge 200 -and $status -lt 300)
      return @{
        Ok = $ok
        StatusCode = $status
        Category = $(if ($ok) { 'ok' } else { Get-SafeErrorCategory $status $false (-not [string]::IsNullOrWhiteSpace($safeMessage)) })
        SafeMessage = $safeMessage
      }
    } catch {
      $status = $null
      $transport = $_.Exception.Message
      try {
        if ($_.Exception.Response) {
          $status = [int]$_.Exception.Response.StatusCode
          $stream = $_.Exception.Response.GetResponseStream()
          if ($stream) {
            $reader = New-Object IO.StreamReader($stream)
            try { $content = $reader.ReadToEnd() } finally { $reader.Dispose(); $reader = $null }
          }
        }
      } catch {}
      $safeMessage = $null
      if (-not [string]::IsNullOrWhiteSpace($content)) {
        try {
          $parsed = $content | ConvertFrom-Json -ErrorAction Stop
          $msg = $parsed.message
          if ($msg -is [System.Array]) { $safeMessage = Redact-SensitiveText (($msg | ForEach-Object { [string]$_ }) -join '; ') }
          elseif ($msg) { $safeMessage = Redact-SensitiveText ([string]$msg) }
        } catch { $safeMessage = $null }
      }
      $hasTransport = -not [string]::IsNullOrWhiteSpace($transport)
      return @{
        Ok = $false
        StatusCode = $status
        Category = Get-SafeErrorCategory $status $hasTransport (-not [string]::IsNullOrWhiteSpace($safeMessage))
        SafeMessage = $safeMessage
      }
    }
  } finally {
    $json = $null
    $resp = $null
    $content = $null
    $parsed = $null
    if ($reader) { try { $reader.Dispose() } catch {} }
    if ($stream) { try { $stream.Dispose() } catch {} }
    $reader = $null
    $stream = $null
  }
}



function Confirm-Or-RegisterAccount([string]$Role, [string]$Username, [Security.SecureString]$PasswordSecure, [string]$ApiBase) {
  $plain = $null
  try {
    $plain = Get-PlainTextFromSecureString $PasswordSecure
    Test-NonEmpty $Username "$Role username"
    Test-NonEmpty $plain "$Role password"

    # Safe existence/auth check: attempt login. Never print raw response body.
    $login = Invoke-JsonPost "$ApiBase/auth/login" @{ identifier = $Username; password = $plain }
    if ($login.Ok) {
      Write-Host "[$Role] Account authenticated successfully." -ForegroundColor Green
      return @{ Status = 'authenticated'; Username = $Username }
    }

    $loginStatus = $login.StatusCode
    $loginMsg = $login.SafeMessage
    $category = $login.Category

    if ($category -eq 'auth_rejected') {
      Write-Host "[$Role] Login rejected (HTTP $loginStatus). Manual review required." -ForegroundColor Red
      if ($loginMsg) { Write-Host "[$Role] Server message (sanitized): $loginMsg" -ForegroundColor Yellow }
      Write-Host "[$Role] Do NOT register automatically. The username may exist with a different password, or the account may be blocked." -ForegroundColor Yellow
      return @{ Status = 'login_rejected_manual_review'; Username = $Username; Code = $loginStatus }
    }

    # All other failures stop: network/timeout, 5xx, malformed, unexpected.
    Write-Host "[$Role] Login check failed; stopping for safety (category=$category, status=$loginStatus)." -ForegroundColor Red
    if ($loginMsg) { Write-Host "[$Role] Server message (sanitized): $loginMsg" -ForegroundColor Yellow }
    if ($category -eq 'network_or_timeout') {
      Write-Host "[$Role] Network/timeout/transport error. Verify API reachability before retrying." -ForegroundColor Yellow
    } elseif ($category -eq 'server_error') {
      Write-Host "[$Role] Server error (5xx). Do not attempt registration after server failure." -ForegroundColor Yellow
    } elseif ($category -eq 'malformed_or_unexpected') {
      Write-Host "[$Role] Malformed/unexpected response. Do not attempt registration." -ForegroundColor Yellow
    } else {
      Write-Host "[$Role] Unexpected response. Do not attempt registration." -ForegroundColor Yellow
    }
    return @{ Status = 'login_check_failed'; Username = $Username; Code = $loginStatus; Category = $category }
  } finally {
    if ($null -ne $plain) {
      $plain = $null
      [GC]::Collect()
      [GC]::WaitForPendingFinalizers()
    }
  }
}

function Confirm-And-RegisterAccount([string]$Role, [string]$Username, [Security.SecureString]$PasswordSecure, [string]$ApiBase) {
  $plain = $null
  $reg = $null
  $verify = $null
  $regBody = $null
  try {
    $plain = Get-PlainTextFromSecureString $PasswordSecure
    Test-NonEmpty $Username "$Role username"
    Test-NonEmpty $plain "$Role password"

    Write-Host "" 
    Write-Host "[$Role] Account creation requires explicit confirmation." -ForegroundColor Yellow
    Write-Host "[$Role] This will call POST $ApiBase/auth/register for username '$Username'." -ForegroundColor Yellow
    Write-Host "[$Role] Only proceed if you are sure this is a NEW local E2E test account and the username is not an existing account with unknown password." -ForegroundColor Yellow
    $confirm = Read-Host "[$Role] Type CREATE to register this new local account, or anything else to cancel"
    if ($confirm -ne 'CREATE') {
      Write-Host "[$Role] Registration cancelled by user." -ForegroundColor Yellow
      return @{ Status = 'registration_cancelled'; Username = $Username }
    }

    $email = Read-Host "[$Role] Enter email for new account"
    $fullName = Read-Host "[$Role] Enter full name (default: Stage3 E2E $Role)"
    if ([string]::IsNullOrWhiteSpace($fullName)) { $fullName = "Stage3 E2E $Role" }
    $dob = Read-Host "[$Role] Enter date of birth YYYY-MM-DD (default: 2000-01-01)"
    if ([string]::IsNullOrWhiteSpace($dob)) { $dob = '2000-01-01' }

    $regBody = @{
      fullName = $fullName
      username = $Username
      email = $email
      password = $plain
      dateOfBirth = $dob
    }
    $reg = Invoke-JsonPost "$ApiBase/auth/register" $regBody
    $regBody = $null

    if (-not $reg.Ok) {
      $regMsg = $reg.SafeMessage
      $regStatus = $reg.StatusCode
      Write-Host "[$Role] Registration failed (status=$regStatus)." -ForegroundColor Red
      if ($regMsg) { Write-Host "[$Role] Server message (sanitized): $regMsg" -ForegroundColor Yellow }
      if ($null -eq $regStatus) { Write-Host "[$Role] Network/timeout/transport failure during registration." -ForegroundColor Yellow }
      elseif ($regStatus -ge 500) { Write-Host "[$Role] Server error during registration." -ForegroundColor Yellow }
      return @{ Status = 'register_failed'; Username = $Username; Code = $regStatus }
    }

    Write-Host "[$Role] Registration succeeded (HTTP $($reg.StatusCode)). Verifying login..." -ForegroundColor Green
    $verify = Invoke-JsonPost "$ApiBase/auth/login" @{ identifier = $Username; password = $plain }
    if ($verify.Ok) {
      Write-Host "[$Role] Post-registration login verification succeeded." -ForegroundColor Green
      return @{ Status = 'registered'; Username = $Username }
    }

    $verifyMsg = $verify.SafeMessage
    $verifyStatus = $verify.StatusCode
    $verifyCategory = $verify.Category
    Write-Host "[$Role] Post-registration login verification FAILED (category=$verifyCategory, status=$verifyStatus)." -ForegroundColor Red
    if ($verifyMsg) { Write-Host "[$Role] Server message (sanitized): $verifyMsg" -ForegroundColor Yellow }
    Write-Host "[$Role] Credentials will NOT be exported. No automatic registration retry will be performed." -ForegroundColor Yellow
    return @{ Status = 'register_verify_failed'; Username = $Username; Code = $verifyStatus; Category = $verifyCategory }
  } finally {
    $plain = $null
    $reg = $null
    $verify = $null
    $regBody = $null
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
  }
}

Clear-Stage3CredentialEnv

Write-Host "Stage 3 local E2E credential setup" -ForegroundColor Cyan
Write-Host "This script does not print or persist passwords/tokens." -ForegroundColor DarkGray
Write-Host "API base: $ApiBase" -ForegroundColor DarkGray

if (-not (Test-LocalApiBase $ApiBase)) {
  if (-not $AllowNonLocalApi) {
    Invoke-SetupFailure "API base '$ApiBase' is not local. Refusing to avoid accidental non-local/prod targeting. Use localhost/127.0.0.1/::1, or pass -AllowNonLocalApi only with explicit intent."
    return
  }
  Write-Host "WARNING: Non-local API base explicitly allowed by -AllowNonLocalApi. Ensure this is not production." -ForegroundColor Yellow
}

$creatorUsername = $null
$creatorPassword = $null
$viewerUsername = $null
$viewerPassword = $null
$creatorMode = $null
$viewerMode = $null
$creatorResult = $null
$viewerResult = $null
try {
  $creatorUsername = Read-Host "Enter TEST_CREATOR_USERNAME"
  $creatorPassword = Read-Host "Enter TEST_CREATOR_PASSWORD" -AsSecureString
  $viewerUsername  = Read-Host "Enter TEST_VIEWER_USERNAME"
  $viewerPassword  = Read-Host "Enter TEST_VIEWER_PASSWORD" -AsSecureString

  try { Test-NonEmpty $creatorUsername "TEST_CREATOR_USERNAME" } catch { Invoke-SetupFailure $_.Exception.Message; return }
  try { Test-NonEmpty $viewerUsername "TEST_VIEWER_USERNAME" } catch { Invoke-SetupFailure $_.Exception.Message; return }

# Decide per account. We only offer registration as an explicit separate decision BEFORE login check? No - we need to know if account exists.
# Safe policy: attempt login; if authenticated, ok. If any failure, stop. Registration is a separate explicit path only when user chooses up front.
Write-Host "" 
Write-Host "For each account, choose mode:" -ForegroundColor Cyan
Write-Host "  [L] Login-check existing account (default)" -ForegroundColor DarkGray
Write-Host "  [R] Register a NEW local E2E account (explicit confirmation required)" -ForegroundColor DarkGray
$creatorMode = Read-Host "Creator mode (L/R)"
$viewerMode  = Read-Host "Viewer mode (L/R)"
if ([string]::IsNullOrWhiteSpace($creatorMode)) { $creatorMode = 'L' }
if ([string]::IsNullOrWhiteSpace($viewerMode)) { $viewerMode = 'L' }
$creatorMode = $creatorMode.Trim().ToUpperInvariant()
$viewerMode = $viewerMode.Trim().ToUpperInvariant()

$creatorResult = $null
$viewerResult = $null

if ($creatorMode -eq 'R') {
  $creatorResult = Confirm-And-RegisterAccount -Role 'creator' -Username $creatorUsername -PasswordSecure $creatorPassword -ApiBase $ApiBase
} elseif ($creatorMode -eq 'L') {
  $creatorResult = Confirm-Or-RegisterAccount -Role 'creator' -Username $creatorUsername -PasswordSecure $creatorPassword -ApiBase $ApiBase
} else {
  Invoke-SetupFailure "Invalid creator mode '$creatorMode'. Use L or R."
  return
}

if ($viewerMode -eq 'R') {
  $viewerResult = Confirm-And-RegisterAccount -Role 'viewer' -Username $viewerUsername -PasswordSecure $viewerPassword -ApiBase $ApiBase
} elseif ($viewerMode -eq 'L') {
  $viewerResult = Confirm-Or-RegisterAccount -Role 'viewer' -Username $viewerUsername -PasswordSecure $viewerPassword -ApiBase $ApiBase
} else {
  Invoke-SetupFailure "Invalid viewer mode '$viewerMode'. Use L or R."
  return
}

$okStatuses = @('authenticated','registered')
if ($creatorResult.Status -notin $okStatuses -or $viewerResult.Status -notin $okStatuses) {
  Write-Host "" 
  Write-Host "Credentials were NOT exported because one or more accounts are not ready." -ForegroundColor Red
  Write-Host ("Creator: {0}" -f $creatorResult.Status)
  Write-Host ("Viewer:  {0}" -f $viewerResult.Status)
  Write-Host "Resolve the issue and re-run. Do not run the Stage 3 harness." -ForegroundColor Yellow
  Clear-Stage3CredentialEnv
  $global:LASTEXITCODE = 1
  if ($script:IsDotSourced) { return } else { exit 1 }
}

# Export only after both accounts are confirmed usable.
$creatorPlain = $null
$viewerPlain = $null
try {
  $creatorPlain = Get-PlainTextFromSecureString $creatorPassword
  $viewerPlain = Get-PlainTextFromSecureString $viewerPassword
  [Environment]::SetEnvironmentVariable('TEST_CREATOR_USERNAME', $creatorUsername, 'Process')
  [Environment]::SetEnvironmentVariable('TEST_CREATOR_PASSWORD', $creatorPlain, 'Process')
  [Environment]::SetEnvironmentVariable('TEST_VIEWER_USERNAME', $viewerUsername, 'Process')
  [Environment]::SetEnvironmentVariable('TEST_VIEWER_PASSWORD', $viewerPlain, 'Process')
} catch {
  Clear-Stage3CredentialEnv
  Invoke-SetupFailure "Failed to export environment variables: $(Redact-SensitiveText $_.Exception.Message)"
  return
} finally {
  $creatorPlain = $null
  $viewerPlain = $null
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
}

# Verify presence and fail closed if anything missing.
$missing = @()
foreach ($name in @('TEST_CREATOR_USERNAME','TEST_CREATOR_PASSWORD','TEST_VIEWER_USERNAME','TEST_VIEWER_PASSWORD')) {
  if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name, 'Process'))) { $missing += $name }
}
if ($missing.Count -gt 0) {
  Clear-Stage3CredentialEnv
  Invoke-SetupFailure "Environment variable export verification failed; cleared partial state."
  return
}

  Write-Host ""
  Write-Host "Environment variable presence (values not shown):" -ForegroundColor Cyan
  foreach ($name in @('TEST_CREATOR_USERNAME','TEST_CREATOR_PASSWORD','TEST_VIEWER_USERNAME','TEST_VIEWER_PASSWORD')) {
    $present = -not [string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name, 'Process'))
    Write-Host ("  {0}={1}" -f $name, $present)
  }
  Write-Host ""
  Write-Host "Next steps (same PowerShell session):" -ForegroundColor Cyan
  Write-Host "  node --check tools/stage2-2-harness/run-stage3.mjs"
  Write-Host "  node tools/stage2-2-harness/run-stage3.mjs"
  Write-Host "Do not claim Stage 3 restored unless the harness passes all required assertions with verified cleanup." -ForegroundColor DarkGray
  $global:LASTEXITCODE = 0
} finally {
  $creatorUsername = $null
  $viewerUsername = $null
  $creatorMode = $null
  $viewerMode = $null
  $creatorResult = $null
  $viewerResult = $null
  $creatorPassword = $null
  $viewerPassword = $null
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
}
