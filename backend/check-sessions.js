const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

function readEnv(p) {
  try {
    const t = fs.readFileSync(p, 'utf8');
    const o = {};
    for (const l of t.split(/\r?\n/)) {
      const m = l.match(/^([^#=]+)=(.*)$/);
      if (m) o[m[1].trim()] = m[2].trim().replace(/^['"]|['"]$/g, '');
    }
    return o;
  } catch { return {}; }
}

const env = { ...readEnv(path.join(process.cwd(), '..', '.env')), ...readEnv(path.join(process.cwd(), '.env')) };
let db = env.DATABASE_URL || '';
try {
  const u = new URL(db);
  if (['postgres', 'db', 'tiknp-postgres'].includes(u.hostname)) u.hostname = '127.0.0.1';
  db = u.toString();
} catch(e) {}

const client = new Client({ connectionString: db, connectionTimeoutMillis: 7000 });
async function main() {
  await client.connect();
  const r = await client.query("SELECT id, public_id, creator_id, status, stream_path, created_at FROM live_sessions WHERE creator_id = '259' ORDER BY created_at DESC LIMIT 10");
  console.log('Sessions for creator 259:', JSON.stringify(r.rows, null, 2));
  await client.end();
}
main().catch(e => { console.error('ERR:', e.message); process.exit(2); });