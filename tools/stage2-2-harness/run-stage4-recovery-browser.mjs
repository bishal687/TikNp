import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { api, redactEvidence } from './lib/harness-core.mjs'
import { loginWithEnvironment, safeFailure } from './lib/legacy-credentials.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const EVIDENCE_DIR = path.join(__dirname, 'evidence')
const TS = new Date().toISOString().replace(/[:.]/g, '-')
const evidence = {
  meta: { ts: new Date().toISOString(), api: process.env.API_BASE || 'http://localhost:3001/api/v1', phase: '4-recovery-browser' },
  steps: [],
  errors: [],
  scenarios: {},
}

function log(message, value) {
  const entry = redactEvidence({ at: new Date().toISOString(), message, ...(value || {}) })
  evidence.steps.push(entry)
  console.log(`[recovery-browser] ${entry.message}`, value ? JSON.stringify(entry) : '')
}

function recordNotTested(id, reason) {
  const scenario = { status: 'NOT_TESTED', reason }
  evidence.scenarios[id] = scenario
  log(`${id}_result`, scenario)
}

try {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true })
  const login = await loginWithEnvironment('HOST')
  const health = await api('GET', '/health', undefined, null, { apiBase: login.apiBase })
  log('preflight_health', { ok: health.ok, status: health.status })
  if (!health.ok || health.json?.data?.status !== 'ok') throw new Error('backend_health_unavailable')
  log('environment_authenticated', { ok: true })

  recordNotTested('A', 'Requires Edge WHIP publishing with fake media devices; no browser was launched by this script.')
  recordNotTested('I', 'Requires Edge WHEP viewing and participant presence; no browser was launched by this script.')
  recordNotTested('C', 'Requires a genuine LIVE WHIP publisher for concurrent END deduplication.')
  recordNotTested('E2', 'Redis-optional recovery is outside this script; no Redis assertion was made.')

  const evidenceFile = path.join(EVIDENCE_DIR, `stage4-recovery-browser-${TS}.json`)
  fs.writeFileSync(evidenceFile, JSON.stringify(redactEvidence(evidence), null, 2), 'utf8')
  log('evidence_saved', { browserScenariosExecuted: false })
} catch (error) {
  const failure = redactEvidence(safeFailure(error))
  evidence.errors.push(failure)
  console.error('[recovery-browser] FATAL:', JSON.stringify(failure))
  process.exitCode = 1
  try {
    fs.mkdirSync(EVIDENCE_DIR, { recursive: true })
    fs.writeFileSync(path.join(EVIDENCE_DIR, `stage4-recovery-browser-${TS}-fatal.json`), JSON.stringify(redactEvidence(evidence), null, 2), 'utf8')
  } catch {
    console.error('[recovery-browser] evidence_write_failed')
  }
}
