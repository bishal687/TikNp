import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const HARNESS = path.resolve(__dirname, '..')
const SECURE_SCRIPT = path.join(HARNESS, 'setup-test-accounts-secure.ps1')
const LEGACY_SCRIPT = path.join(HARNESS, 'setup-test-accounts.ps1')
const POWERSHELL = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe'

function sentinelEnvironment(apiBase) {
  const suffix = randomBytes(9).toString('hex')
  return {
    ...process.env,
    API_BASE: apiBase,
    HOST_USERNAME: `phase0host${suffix}`,
    HOST_PASSWORD: `HostSentinel-${suffix}`,
    GUEST1_USERNAME: `phase0guest1${suffix}`,
    GUEST1_PASSWORD: `GuestOneSentinel-${suffix}`,
    GUEST2_USERNAME: `phase0guest2${suffix}`,
    GUEST2_PASSWORD: `GuestTwoSentinel-${suffix}`,
  }
}

async function mockApi(t, mode = 'success') {
  const calls = []
  const server = http.createServer((req, res) => {
    calls.push({ method: req.method, path: new URL(req.url, 'http://127.0.0.1').pathname })
    req.resume()
    res.setHeader('Content-Type', 'application/json')
    if (req.method === 'GET' && req.url === '/api/v1/health') {
      if (mode === 'wrong-health') return res.end(JSON.stringify({ success: true, status: 'ok' }))
      return res.end(JSON.stringify({ success: true, data: { status: 'ok' } }))
    }
    if (req.method === 'POST' && req.url === '/api/v1/auth/register') {
      const registrations = calls.filter(call => call.path === '/api/v1/auth/register').length
      if (mode === 'duplicate' && registrations === 2) {
        res.statusCode = 409
        return res.end(JSON.stringify({ success: false, message: 'Username already taken' }))
      }
      if (mode === 'same-public-id') {
        res.statusCode = 201
        return res.end(JSON.stringify({ success: true, data: { user: { public_id: 'duplicate-public-id' } } }))
      }
      res.statusCode = 201
      return res.end(JSON.stringify({ success: true, data: { user: { public_id: `public-${registrations}` } } }))
    }
    if (req.url === '/api/v1/auth/login') {
      calls.push({ method: req.method, path: '/api/v1/auth/login', forbiddenFallback: true })
      res.statusCode = 500
      return res.end(JSON.stringify({ success: false }))
    }
    res.statusCode = 404
    res.end(JSON.stringify({ success: false }))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  return { calls, base: `http://127.0.0.1:${server.address().port}/api/v1` }
}

function runPowerShell(args, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(POWERSHELL, ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', ...args], {
      env,
      windowsHide: true,
    })
    let stdout = ''
    let stderr = ''
    const timer = setTimeout(() => {
      child.kill()
      reject(new Error('PowerShell test process timed out'))
    }, 20000)
    child.stdout.on('data', chunk => { stdout += chunk.toString() })
    child.stderr.on('data', chunk => { stderr += chunk.toString() })
    child.on('error', error => { clearTimeout(timer); reject(error) })
    child.on('close', status => { clearTimeout(timer); resolve({ status, stdout, stderr }) })
  })
}

function assertNoSentinels(result, env) {
  const output = `${result.stdout}\n${result.stderr}`
  for (const key of ['HOST_PASSWORD', 'GUEST1_PASSWORD', 'GUEST2_PASSWORD']) {
    assert.equal(output.includes(env[key]), false, `${key} leaked to process output`)
  }
  assert.doesNotMatch(output, /(?:HOST|GUEST1|GUEST2)_(?:PASSWORD|TOKEN)=/i)
}

test('PowerShell parser accepts both account setup scripts', async () => {
  const command = "$tokens=$null;$errors=$null;[System.Management.Automation.Language.Parser]::ParseFile($env:AVYRA_SCRIPT_PATH,[ref]$tokens,[ref]$errors)|Out-Null;if($errors.Count -gt 0){exit 1};'syntax_ok'"
  for (const script of [SECURE_SCRIPT, LEGACY_SCRIPT]) {
    const result = await runPowerShell(['-Command', command], { ...process.env, AVYRA_SCRIPT_PATH: script })
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /syntax_ok/)
  }
})

test('dot-sourced helpers enforce loopback, parse health, and round-trip hidden SecureString input', async t => {
  const mock = await mockApi(t)
  const env = sentinelEnvironment(mock.base)
  env.AVYRA_SECURE_SCRIPT = SECURE_SCRIPT
  env.AVYRA_TEST_PASSWORD = env.HOST_PASSWORD
  const command = [
    ". $env:AVYRA_SECURE_SCRIPT -DefinitionsOnly",
    "$secure=ConvertTo-SecureString -String $env:AVYRA_TEST_PASSWORD -AsPlainText -Force",
    "Register-SecureStringForCleanup -SecureString $secure",
    "$roundTrip=(Get-PlaintextFromSecureString -SecureString $secure) -ceq $env:AVYRA_TEST_PASSWORD",
    "$local=Test-LocalApiBase -Uri $env:API_BASE",
    "$remote=Test-LocalApiBase -Uri 'http://example.invalid/api/v1'",
    "$health=Test-BackendHealth -ApiBase $env:API_BASE",
    "Dispose-AllSecureStrings",
    "[pscustomobject]@{roundTrip=$roundTrip;local=$local;remote=$remote;health=$health;remaining=@($script:SecureStrings).Count}|ConvertTo-Json -Compress",
  ].join(';')
  const result = await runPowerShell(['-Command', command], env)
  assert.equal(result.status, 0, result.stderr)
  const output = JSON.parse(result.stdout.trim())
  assert.deepEqual(output, { roundTrip: true, local: true, remote: false, health: true, remaining: 0 })
  assertNoSentinels(result, env)
})

test('environment-only setup registers three distinct accounts without outputting secrets or login fallback', async t => {
  const mock = await mockApi(t)
  const env = sentinelEnvironment(mock.base)
  const result = await runPowerShell(['-File', SECURE_SCRIPT, '-UseEnvironment'], env)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /Registration complete/)
  assert.equal(mock.calls.filter(call => call.path === '/api/v1/auth/register').length, 3)
  assert.equal(mock.calls.some(call => call.path === '/api/v1/auth/login'), false)
  assertNoSentinels(result, env)
})

test('duplicate registration aborts immediately and never falls back to login', async t => {
  const mock = await mockApi(t, 'duplicate')
  const env = sentinelEnvironment(mock.base)
  const result = await runPowerShell(['-File', LEGACY_SCRIPT], env)
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stdout, /ABORT: duplicate/)
  assert.match(result.stdout, /No login fallback was attempted/)
  assert.equal(mock.calls.filter(call => call.path === '/api/v1/auth/register').length, 2)
  assert.equal(mock.calls.some(call => call.path === '/api/v1/auth/login'), false)
  assertNoSentinels(result, env)
})

test('non-distinct returned public IDs abort without authenticating existing accounts', async t => {
  const mock = await mockApi(t, 'same-public-id')
  const env = sentinelEnvironment(mock.base)
  const result = await runPowerShell(['-File', SECURE_SCRIPT, '-UseEnvironment'], env)
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stdout, /public_ids_not_distinct/)
  assert.equal(mock.calls.some(call => call.path === '/api/v1/auth/login'), false)
  assertNoSentinels(result, env)
})

test('incorrect health response shape aborts before registration', async t => {
  const mock = await mockApi(t, 'wrong-health')
  const env = sentinelEnvironment(mock.base)
  const result = await runPowerShell(['-File', SECURE_SCRIPT, '-UseEnvironment'], env)
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stdout, /backend_unhealthy/)
  assert.equal(mock.calls.some(call => call.path === '/api/v1/auth/register'), false)
  assertNoSentinels(result, env)
})

test('non-loopback API_BASE is rejected before any request', async t => {
  const mock = await mockApi(t)
  const env = sentinelEnvironment('http://example.invalid/api/v1')
  const result = await runPowerShell(['-File', SECURE_SCRIPT, '-UseEnvironment'], env)
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stdout, /failed safely/)
  assert.equal(mock.calls.length, 0)
  assertNoSentinels(result, env)
})

test('missing environment credentials abort without registration or secret output', async t => {
  const mock = await mockApi(t)
  const env = sentinelEnvironment(mock.base)
  delete env.GUEST2_PASSWORD
  const result = await runPowerShell(['-File', SECURE_SCRIPT, '-UseEnvironment'], env)
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stdout, /failed safely/)
  assert.equal(mock.calls.some(call => call.path === '/api/v1/auth/register'), false)
  assert.equal(`${result.stdout}\n${result.stderr}`.includes(env.HOST_PASSWORD), false)
})
