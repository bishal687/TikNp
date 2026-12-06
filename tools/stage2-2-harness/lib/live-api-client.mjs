import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')

export async function api(method, p, body, token, apiBase) {
  const API = apiBase || process.env.API_BASE || 'http://localhost:3001/api/v1'
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API}${p}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const text = await res.text()
  let json = null; try { json = text ? JSON.parse(text) : null } catch { json = { raw: text } }
  if (json?.data?.access_token) json.data.access_token = '[REDACTED]'
  if (json?.data?.publish?.token) json.data.publish.token = '[REDACTED]'
  return { status: res.status, ok: res.ok, json, text }
}

export async function dbQuery(sql, params = []) {
  const paramsJson = JSON.stringify(params)
  const script = `const fs=require('fs'),path=require('path');function readEnv(p){try{const t=fs.readFileSync(p,'utf8');const o={};for(const l of t.split(/\\r?\\n/)){const m=l.match(/^([^#=]+)=(.*)$/);if(m)o[m[1].trim()]=m[2].trim().replace(/^['\\\"]|['\\\"]$/g,'')}return o}catch{return {}}}const env={...readEnv(path.join(process.cwd(),'..','.env')),...readEnv(path.join(process.cwd(),'.env'))};let db=env.DATABASE_URL||''; try{const u=new URL(db); if(['postgres','db','avyra-postgres'].includes(u.hostname)) u.hostname='127.0.0.1'; db=u.toString()}catch(e){}const {Client}=require('pg');(async()=>{const c=new Client({connectionString:db,connectionTimeoutMillis:7000});await c.connect();const r=await c.query(${JSON.stringify(sql)}, ${paramsJson});console.log(JSON.stringify(r.rows));await c.end()})().catch(e=>{console.error('ERR:'+e.message);process.exit(2)})`
  const r = await new Promise((resolve) => {
    const p = spawn('node', ['-e', script], { cwd: path.join(ROOT, 'backend'), shell: false, env: process.env })
    let out = '', err = ''
    p.stdout.on('data', d => out += d.toString())
    p.stderr.on('data', d => err += d.toString())
    p.on('close', code => resolve({ code, out, err }))
  })
  if (r.code !== 0) throw new Error(`dbQuery failed: ${(r.err || r.out || '').trim()}`)
  const lines = r.out.trim().split(/\r?\n/).filter(Boolean)
  return JSON.parse(lines[lines.length - 1] || '[]')
}

export function runDocker(args) {
  return new Promise((resolve) => {
    const p = spawn('docker', args, { shell: false })
    let out = '', err = ''
    p.stdout.on('data', d => out += d.toString())
    p.stderr.on('data', d => err += d.toString())
    p.on('close', code => resolve({ code, out, err }))
  })
}
