import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

export function launchBrowser(url, userDataDir, edgePath) {
  const EDGE = edgePath || process.env.EDGE_BIN || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  const args = [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--mute-audio',
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
    '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    url,
  ]
  return spawn(EDGE, args, { windowsHide: true })
}

export function killBrowser(proc) {
  try { if (proc && !proc.killed) proc.kill() } catch {}
}

export function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }
