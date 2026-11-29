[CmdletBinding()]
param(
    [switch]$UseEnvironment,
    [switch]$DefinitionsOnly
)

# TikNP Phase 0 test-account setup.
# - No hardcoded credentials, login fallback, token output, or shell assignments.
# - Interactive mode hides passwords; environment mode is entirely non-interactive.
# - Requests are restricted to an explicit loopback API base.
# - Duplicate registration aborts without authenticating or modifying existing accounts.

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
# This script talks only to loopback; bypass any machine-level proxy in this process.
[System.Net.WebRequest]::DefaultWebProxy = $null

$script:SecureStrings = @()

function Register-SecureStringForCleanup {
    param([System.Security.SecureString]$SecureString)
    if ($null -ne $SecureString) { $script:SecureStrings += $SecureString }
}

function Dispose-AllSecureStrings {
    foreach ($secure in $script:SecureStrings) {
        try {
            if ($null -ne $secure -and -not $secure.IsReadOnly()) { $secure.Dispose() }
        } catch {
            # Disposal must not mask the setup result or expose diagnostics.
        }
    }
    $script:SecureStrings = @()
}

function Get-PlaintextFromSecureString {
    param([System.Security.SecureString]$SecureString)
    if ($null -eq $SecureString -or $SecureString.Length -eq 0) { return $null }
    $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecureString)
    try {
        if ([System.IntPtr]::Zero -eq $bstr) { return $null }
        return [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    } finally {
        [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
}

function Test-ObjectProperty {
    param($Object, [string]$Name)
    return ($null -ne $Object -and $Object.PSObject.Properties.Name -contains $Name)
}

function Test-LocalApiBase {
    param([string]$Uri)
    try {
        $parsed = [Uri]$Uri
        if ($parsed.Scheme -notin @('http', 'https')) { return $false }
        if ($parsed.UserInfo -or $parsed.Query -or $parsed.Fragment) { return $false }
        $hostName = $parsed.Host.Trim('[', ']').ToLowerInvariant()
        return ($hostName -in @('localhost', '127.0.0.1', '::1'))
    } catch { return $false }
}

function Resolve-TestAccountApiBase {
    param([string]$Uri)
    $candidate = if ([string]::IsNullOrWhiteSpace($Uri)) { $env:API_BASE } else { $Uri }
    if ([string]::IsNullOrWhiteSpace($candidate)) { $candidate = 'http://localhost:3001/api/v1' }
    if (-not (Test-LocalApiBase -Uri $candidate)) { throw 'API_BASE must be an HTTP(S) loopback URL without credentials, query, or fragment.' }
    return $candidate.TrimEnd('/')
}

function Test-BackendHealth {
    param([string]$ApiBase)
    try {
        $response = Invoke-RestMethod -Method Get -Uri "$ApiBase/health" -TimeoutSec 10
        return ($null -ne $response -and (Test-ObjectProperty -Object $response -Name 'success') -and $response.success -eq $true -and
            (Test-ObjectProperty -Object $response -Name 'data') -and (Test-ObjectProperty -Object $response.data -Name 'status') -and $response.data.status -eq 'ok')
    } catch { return $false }
    finally { $response = $null }
}

function Get-ExceptionStatusCode {
    param([System.Exception]$Exception)
    if ($null -eq $Exception) { return 'unknown' }
    if (Test-ObjectProperty -Object $Exception -Name 'Response' -and $null -ne $Exception.Response) {
        $status = $Exception.Response.StatusCode
        if ($null -ne $status) { return ([int]$status).ToString() }
    }
    if ($null -ne $Exception.InnerException) { return Get-ExceptionStatusCode -Exception $Exception.InnerException }
    return 'unknown'
}

function Get-RegistrationErrorCategory {
    param([System.Exception]$Exception, [string]$StatusCode)
    $message = if ($null -eq $Exception -or $null -eq $Exception.Message) { '' } else { $Exception.Message.ToLowerInvariant() }
    if ($message -like '*already taken*') { return 'duplicate_username' }
    if ($message -like '*already registered*') { return 'duplicate_email_or_phone' }
    if ($message -like '*invalid username*') { return 'invalid_username' }
    if ($message -like '*invalid date of birth*') { return 'invalid_date_of_birth' }
    if ($message -like '*13 years old*') { return 'underage' }
    if ($StatusCode -eq '409') { return 'duplicate_conflict' }
    if ($StatusCode -eq '400') { return 'client_error_400' }
    if ($StatusCode -like '4*') { return 'client_error_4xx' }
    if ($StatusCode -like '5*') { return 'server_error_5xx' }
    return 'registration_failed'
}

function Test-TestUsername {
    param([string]$Username)
    return (-not [string]::IsNullOrWhiteSpace($Username) -and $Username -match '^[a-z0-9_]{3,30}$')
}

function Get-EnvironmentCredentials {
    $credentials = @()
    $usernames = @()
    foreach ($role in @('host', 'guest1', 'guest2')) {
        $prefix = $role.ToUpperInvariant()
        $username = [Environment]::GetEnvironmentVariable("${prefix}_USERNAME", 'Process')
        $password = [Environment]::GetEnvironmentVariable("${prefix}_PASSWORD", 'Process')
        if ([string]::IsNullOrWhiteSpace($username) -or [string]::IsNullOrWhiteSpace($password)) {
            throw "Missing environment credentials for $role. Set ${prefix}_USERNAME and ${prefix}_PASSWORD without printing values."
        }
        $username = $username.Trim().ToLowerInvariant()
        if (-not (Test-TestUsername -Username $username)) { throw "Invalid environment username for $role." }
        if ($usernames -contains $username) { throw 'Environment usernames must be distinct.' }
        $usernames += $username
        $credentials += @{ Role = $role; Username = $username; PasswordPlain = $password; PasswordSecure = $null }
    }
    return $credentials
}

function Read-InteractiveCredentials {
    $credentials = @()
    $usernames = @()
    foreach ($role in @('host', 'guest1', 'guest2')) {
        $username = (Read-Host -Prompt "Username for $role account").Trim().ToLowerInvariant()
        if (-not (Test-TestUsername -Username $username)) { throw "Invalid username for $role." }
        if ($usernames -contains $username) { throw 'Usernames must be distinct.' }
        $usernames += $username
        $credentials += @{ Role = $role; Username = $username; PasswordPlain = $null; PasswordSecure = $null }
    }
    for ($index = 0; $index -lt 3; $index++) {
        $role = $credentials[$index].Role
        $secure = Read-Host -AsSecureString -Prompt "Password for $role account (input hidden)"
        if ($null -eq $secure -or $secure.Length -eq 0) { throw "Password for $role cannot be empty." }
        Register-SecureStringForCleanup -SecureString $secure
        $credentials[$index].PasswordSecure = $secure
    }
    return $credentials
}

function Register-Account {
    param(
        [string]$Username,
        [string]$PasswordPlain,
        [string]$ApiBase
    )
    if (-not (Test-LocalApiBase -Uri $ApiBase)) { throw 'Registration endpoint is not loopback.' }
    if (-not (Test-TestUsername -Username $Username)) { throw 'Invalid registration username.' }
    if ([string]::IsNullOrWhiteSpace($PasswordPlain)) { throw 'Registration password is required.' }

    $body = $null
    $response = $null
    $parsed = $null
    try {
        $body = @{
            fullName = "TikNP Test $Username"
            username = $Username
            password = $PasswordPlain
            dateOfBirth = (Get-Date).AddYears(-20).ToString('yyyy-MM-dd')
        } | ConvertTo-Json -Depth 3
        $response = Invoke-WebRequest -Method Post -Uri "$ApiBase/auth/register" -Body $body -ContentType 'application/json' -UseBasicParsing -TimeoutSec 30
        $statusCode = [int]$response.StatusCode
        try { $parsed = $response.Content | ConvertFrom-Json -ErrorAction Stop } catch { $parsed = $null }
        if ($statusCode -ge 200 -and $statusCode -lt 300 -and $null -ne $parsed -and
            (Test-ObjectProperty -Object $parsed -Name 'success') -and $parsed.success -eq $true -and
            (Test-ObjectProperty -Object $parsed -Name 'data') -and $null -ne $parsed.data -and
            (Test-ObjectProperty -Object $parsed.data -Name 'user') -and $null -ne $parsed.data.user -and
            (Test-ObjectProperty -Object $parsed.data.user -Name 'public_id') -and -not [string]::IsNullOrWhiteSpace($parsed.data.user.public_id)) {
            return @{ Status = 'created'; PublicId = [string]$parsed.data.user.public_id; Category = 'ok'; StatusCode = $statusCode }
        }
        return @{ Status = 'failed'; PublicId = $null; Category = 'malformed_or_unexpected'; StatusCode = $statusCode }
    } catch {
        $statusCode = Get-ExceptionStatusCode -Exception $_.Exception
        $category = Get-RegistrationErrorCategory -Exception $_.Exception -StatusCode $statusCode
        if ($category -like 'duplicate*') {
            return @{ Status = 'duplicate'; PublicId = $null; Category = $category; StatusCode = $statusCode }
        }
        return @{ Status = 'failed'; PublicId = $null; Category = $category; StatusCode = $statusCode }
    } finally {
        $body = $null
        $response = $null
        $parsed = $null
    }
}

function Invoke-TestAccountSetup {
    param([switch]$UseEnvironment)
    $apiBase = Resolve-TestAccountApiBase -Uri $env:API_BASE
    if (-not (Test-BackendHealth -ApiBase $apiBase)) { return @{ ExitCode = 1; Reason = 'backend_unhealthy'; Created = @() } }
    $credentials = if ($UseEnvironment) { Get-EnvironmentCredentials } else { Read-InteractiveCredentials }
    $created = @()
    foreach ($credential in $credentials) {
        $passwordPlain = if ($null -ne $credential.PasswordSecure) { Get-PlaintextFromSecureString -SecureString $credential.PasswordSecure } else { $credential.PasswordPlain }
        try { $result = Register-Account -Username $credential.Username -PasswordPlain $passwordPlain -ApiBase $apiBase }
        finally { $passwordPlain = $null }
        if ($result.Status -ne 'created') {
            return @{ ExitCode = 1; Reason = $result.Status; Category = $result.Category; Created = $created }
        }
        $created += @{ Role = $credential.Role; Username = $credential.Username; PublicId = $result.PublicId }
        $credential.PasswordPlain = $null
    }
    $distinctIds = @($created | ForEach-Object { $_.PublicId } | Select-Object -Unique)
    if ($distinctIds.Count -ne 3) { return @{ ExitCode = 1; Reason = 'public_ids_not_distinct'; Created = $created } }
    return @{ ExitCode = 0; Reason = 'registered'; Created = $created }
}

if ($DefinitionsOnly) { return }

try {
    $setup = Invoke-TestAccountSetup -UseEnvironment:$UseEnvironment
    if ($setup.ExitCode -ne 0) {
        Write-Host "ABORT: $($setup.Reason). No login fallback was attempted."
        $createdCount = @($setup.Created).Count
        if ($createdCount -gt 0) { Write-Host "PARTIAL REGISTRATION: $createdCount account(s) were created before the abort and were not modified or deleted." }
        if (Test-ObjectProperty -Object $setup -Name 'Category' -and -not [string]::IsNullOrWhiteSpace($setup.Category)) { Write-Host "CATEGORY: $($setup.Category)" }
        exit 1
    }
    Write-Host 'Registration complete. Three distinct public IDs were received.'
    foreach ($account in $setup.Created) { Write-Host "  $($account.Role): registered (values not shown)." }
    Write-Host 'No passwords, access tokens, refresh tokens, or shell-compatible assignments were printed or persisted.'
    Write-Host 'Provide HOST_USERNAME/HOST_PASSWORD and GUEST1/GUEST2 credentials to the harness through environment variables.'
    exit 0
} catch {
    Write-Host 'ABORT: Account setup failed safely. No credentials or response bodies are shown.'
    exit 1
} finally {
    Dispose-AllSecureStrings
}
